import { Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { dbStore, loadData, saveData, logAudit, generateID } from '../db/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { upsertCoordCacheEntries, getCoordKey, parseCoordNumber } from '../utils/locationResolver.js';

function maskPhone(phone: string): string {
  if (!phone || phone.length <= 5) return '***';
  return phone.substring(0, 4) + '*** **' + phone.substring(phone.length - 3);
}

function maskEmail(email: string): string {
  if (!email) return '***';
  const parts = email.split('@');
  if (parts.length < 2) return '***';
  return parts[0].substring(0, 3) + '***@' + parts[1];
}

// 1. Get Customers Master List
export async function getCustomers(req: AuthRequest, res: Response) {
  await loadData();
  const user = req.user!;
  let customers = dbStore.data.customers.filter(c => !c.is_deleted);

  if (user.role === 'SALES_EXECUTIVE') {
    customers = customers.filter(c => c.assigned_employee_id === user.id);
  }

  const enriched = customers.map(c => {
    const assignedUser = dbStore.data.users.find(u => u.id === c.assigned_employee_id);
    const linkedLeads = dbStore.data.leads.filter(l => l.customer_id === c.id);
    return {
      ...c,
      assigned_employee_name: assignedUser ? assignedUser.full_name : 'Unassigned',
      leads_count: linkedLeads.length,
      linked_leads: linkedLeads
    };
  });

  return res.json({
    status: 'SUCCESS',
    data: enriched
  });
}

// 2. Duplicate Detection Algorithm
export async function checkDuplicateCustomer(req: AuthRequest, res: Response) {
  const { mobile, alternate_mobile, email, full_name } = req.body;
  await loadData();

  if (!mobile && !email && !full_name) {
    return res.status(400).json({ status: 'ERROR', message: 'mobile, email, or full_name is required for duplicate check.' });
  }

  const cleanMobile = mobile ? mobile.replace(/\D/g, '') : '';
  const cleanAltMobile = alternate_mobile ? alternate_mobile.replace(/\D/g, '') : '';

  let matchReason = '';
  const match = dbStore.data.customers.find(c => {
    if (cleanMobile && c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile) {
      matchReason = 'MATCHING_MOBILE';
      return true;
    }
    if (cleanAltMobile && c.alternate_mobile && c.alternate_mobile.replace(/\D/g, '') === cleanAltMobile) {
      matchReason = 'MATCHING_ALTERNATE_MOBILE';
      return true;
    }
    if (email && c.email && c.email.toLowerCase() === email.toLowerCase()) {
      matchReason = 'MATCHING_EMAIL';
      return true;
    }
    if (full_name && c.full_name && c.full_name.toLowerCase() === full_name.toLowerCase()) {
      matchReason = 'SIMILAR_FULL_NAME';
      return true;
    }
    return false;
  });

  if (match) {
    const owner = dbStore.data.users.find(u => u.id === match.assigned_employee_id);
    const linkedLeads = dbStore.data.leads.filter(l => l.customer_id === match.id);

    return res.json({
      status: 'DUPLICATE_FOUND',
      warning: 'Possible Existing Customer Found',
      match_reason: matchReason,
      existing_customer: {
        customer_id: match.id,
        customer_number: match.customer_number,
        full_name: match.full_name,
        existing_owner: owner ? owner.full_name : 'Unassigned',
        customer_status: match.customer_status,
        linked_leads_count: linkedLeads.length
      }
    });
  }

  return res.json({
    status: 'NO_DUPLICATE',
    message: 'No existing duplicate customer detected.'
  });
}

// 3. Create Customer Master Record (Comprehensive Requirement Options)
export async function createCustomer(req: AuthRequest, res: Response) {
  const { 
    full_name, mobile, alternate_mobile, email, address, city, dob,
    preferred_location, property_type, configuration, budget_min, budget_max, 
    purchase_timeline, loan_required, investment_purpose, family_requirements, preferred_projects, notes,
    lead_source, sub_source, referral_source, assigned_employee_id, team_leader_id, priority: formPriority
  } = req.body;

  if (!full_name || !mobile) {
    return res.status(400).json({ status: 'ERROR', message: 'full_name and mobile are required.' });
  }

  await loadData();

  const cleanMobile = mobile.replace(/\D/g, '');
  const existing = dbStore.data.customers.find(c => c.mobile && c.mobile.replace(/\D/g, '') === cleanMobile);

  if (existing) {
    logAudit(req.user?.id || null, 'DUPLICATE_CUSTOMER_BLOCKED', 'CUSTOMER', `Blocked duplicate customer creation for mobile: ${mobile}`, req.ip);

    dbStore.data.fraud_alerts.unshift({
      id: uuidv4(),
      user_id: req.user?.id || null,
      alert_type: 'DUPLICATE_CUSTOMER_SUBMISSION',
      severity: 'MEDIUM',
      description: `Attempted creation of duplicate customer for mobile ${mobile}`,
      status: 'ACTIVE',
      timestamp: new Date().toISOString()
    });
    saveData();

    return res.status(409).json({
      status: 'ERROR',
      error_code: 'DUPLICATE_CUSTOMER',
      message: `A customer record with mobile number ${mobile} already exists in Customer Master (${existing.customer_number}).`,
      existing_customer_number: existing.customer_number
    });
  }

  const customerNumber = generateID('SRM-CUS');
  const leadNumber = generateID('SRM-LEAD');

  // Customer Priority & Risk Scoring (0-100)
  let score = 50;
  if (budget_max && budget_max >= 10000000) score += 20;
  if (purchase_timeline && purchase_timeline.includes('< 30 Days')) score += 15;
  if (lead_source === 'Direct Referral' || lead_source === 'Google Search') score += 15;

  let priority: 'HOT' | 'WARM' | 'MEDIUM' | 'COLD' = formPriority || 'WARM';
  if (!formPriority) {
    if (score >= 80) priority = 'HOT';
    else if (score >= 60) priority = 'WARM';
    else if (score >= 40) priority = 'MEDIUM';
    else priority = 'COLD';
  }

  const newCustId = uuidv4();
  const newCustomer = {
    id: newCustId,
    customer_number: customerNumber,
    full_name,
    mobile,
    alternate_mobile: alternate_mobile || null,
    email: email || null,
    address: address || null,
    city: city || 'Hyderabad',
    dob: dob || null,
    preferred_location: preferred_location || null,
    property_type: property_type || 'Flat / Apartment',
    configuration: configuration || '3BHK',
    budget_min: budget_min || 0,
    budget_max: budget_max || 0,
    purchase_timeline: purchase_timeline || 'Immediate (< 30 Days)',
    loan_required: Boolean(loan_required),
    investment_purpose: investment_purpose || 'Self / End Use',
    family_requirements: family_requirements || null,
    preferred_projects: preferred_projects || null,
    notes: notes || null,
    lead_source: lead_source || 'Meta Ads',
    sub_source: sub_source || null,
    referral_source: referral_source || null,
    assigned_employee_id: assigned_employee_id || req.user?.id || null,
    team_leader_id: team_leader_id || null,
    customer_status: 'NEW',
    source: lead_source || 'Meta Ads',
    status: 'NEW',
    quality_score: score,
    lead_score: score,
    priority,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    created_by: req.user?.id || undefined,
    is_deleted: false
  };

  // Auto-create initial Lead record linked to Customer
  const newLead = {
    id: uuidv4(),
    lead_number: leadNumber, // SRM-LEAD-2026-001245
    customer_id: newCustId,
    source: lead_source || 'Meta Ads',
    property_requirement: `${configuration || '3BHK'} in ${preferred_location || 'Selected Area'}`,
    budget: budget_max || 0,
    assigned_employee_id: assigned_employee_id || req.user?.id || null,
    lead_status: 'New',
    lead_score: score,
    priority,
    created_at: new Date().toISOString(),
    last_activity: new Date().toISOString(),
    next_followup: new Date(Date.now() + 24 * 3600000).toISOString()
  };

  dbStore.data.customers.unshift(newCustomer);
  dbStore.data.leads.unshift(newLead);
  saveData();

  logAudit(req.user?.id || null, 'CREATE_CUSTOMER_MASTER', 'CUSTOMER', `Customer Master created: ${customerNumber} with Lead ${leadNumber}`, req.ip);

  return res.status(201).json({
    status: 'SUCCESS',
    message: 'Customer Master record created successfully.',
    data: {
      customer_id: newCustId,
      customer_number: customerNumber,
      lead_number: leadNumber,
      full_name,
      priority,
      lead_score: score
    }
  });
}

// 3.5. Update Customer Record
export async function updateCustomer(req: AuthRequest, res: Response) {
  const { id } = req.params;
  const updateData = req.body;
  await loadData();

  const index = dbStore.data.customers.findIndex(c => c.id === id || c.customer_number === id);
  if (index === -1) {
    return res.status(404).json({ status: 'ERROR', message: 'Customer not found.' });
  }

  dbStore.data.customers[index] = {
    ...dbStore.data.customers[index],
    ...updateData,
    updated_at: new Date().toISOString()
  };

  saveData();
  logAudit(req.user?.id || null, 'UPDATE_CUSTOMER', 'CUSTOMER', `Customer updated: ${dbStore.data.customers[index].customer_number}`, req.ip);

  return res.json({
    status: 'SUCCESS',
    message: 'Customer updated successfully.',
    data: dbStore.data.customers[index]
  });
}

// 3.6. Delete Customer Record
export async function deleteCustomer(req: AuthRequest, res: Response) {
  const { id } = req.params;
  await loadData();

  const customer = dbStore.data.customers.find(c => c.id === id || c.customer_number === id);
  if (!customer) {
    return res.status(404).json({ status: 'ERROR', message: 'Customer not found.' });
  }

  customer.is_deleted = true;
  customer.updated_at = new Date().toISOString();

  dbStore.data.customers = dbStore.data.customers.filter(c => c.id !== id && c.customer_number !== id);

  saveData();
  logAudit(req.user?.id || null, 'DELETE_CUSTOMER', 'CUSTOMER', `Customer deleted: ${customer.customer_number}`, req.ip);

  return res.json({
    status: 'SUCCESS',
    message: 'Customer deleted successfully.',
    deleted_id: id
  });
}

// 4. Complete Customer 360┬░ Profile Dataset (18 Streams)
export async function getCustomer360(req: AuthRequest, res: Response) {
  const { id } = req.params;
  await loadData();

  const customer = dbStore.data.customers.find(c => c.id === id || c.customer_number === id);
  if (!customer) {
    return res.status(404).json({ status: 'ERROR', message: 'Customer not found.' });
  }

  const assignedUser = dbStore.data.users.find(u => u.id === customer.assigned_employee_id);
  const teamLead = dbStore.data.users.find(u => u.id === customer.team_leader_id);

  const linkedLeads = dbStore.data.leads.filter(l => l.customer_id === customer.id);
  const siteVisits = dbStore.data.site_visits.filter(v => v.lead_id === customer.id || linkedLeads.some(l => l.id === v.lead_id));
  const bookings = dbStore.data.bookings.filter(b => b.lead_id === customer.id || linkedLeads.some(l => l.id === b.lead_id));
  const commissions = dbStore.data.commissions.filter(c => bookings.some(b => b.id === c.booking_id));
  const followups = dbStore.data.followups.filter(f => f.customer_id === customer.id);
  const transfers = dbStore.data.lead_transfers.filter(t => t.customer_id === customer.id);

  return res.json({
    status: 'SUCCESS',
    data: {
      profile: {
        ...customer,
        assigned_employee_name: assignedUser ? assignedUser.full_name : 'Unassigned',
        team_leader_name: teamLead ? teamLead.full_name : 'N/A'
      },
      streams: {
        all_leads: linkedLeads,
        site_visits: siteVisits,
        bookings,
        commissions,
        followups,
        transfers,
        audit_history: dbStore.data.audit_logs.slice(0, 10)
      }
    }
  });
}

// 5. Submit Lead Transfer Request
export async function submitTransferRequest(req: AuthRequest, res: Response) {
  const { lead_id, requested_owner_id, reason } = req.body;
  if (!lead_id || !reason) {
    return res.status(400).json({ status: 'ERROR', message: 'lead_id and reason are required.' });
  }

  await loadData();
  const lead = dbStore.data.leads.find(l => l.id === lead_id || l.lead_number === lead_id);
  if (!lead) {
    return res.status(404).json({ status: 'ERROR', message: 'Lead record not found.' });
  }

  const currentOwner = dbStore.data.users.find(u => u.id === lead.assigned_employee_id);
  const reqOwner = dbStore.data.users.find(u => u.id === requested_owner_id);

  const transfer = {
    id: uuidv4(),
    lead_id: lead.lead_number,
    customer_id: lead.customer_id,
    requested_by: req.user?.id || 'Unknown',
    current_owner: currentOwner ? currentOwner.full_name : 'Unassigned',
    requested_owner: reqOwner ? reqOwner.full_name : 'Requested Executive',
    reason,
    status: 'PENDING' as const,
    created_at: new Date().toISOString()
  };

  dbStore.data.lead_transfers.unshift(transfer);
  saveData();

  logAudit(req.user?.id || null, 'LEAD_TRANSFER_REQUEST', 'CRM', `Transfer request submitted for lead ${lead.lead_number}`, req.ip);

  return res.status(201).json({
    status: 'SUCCESS',
    message: 'Lead transfer request submitted. Pending manager approval.',
    data: transfer
  });
}

// 6. Approve or Reject Lead Transfer Request
export async function handleTransferApproval(req: AuthRequest, res: Response) {
  const { transfer_id, action } = req.body;
  if (!transfer_id || !action) {
    return res.status(400).json({ status: 'ERROR', message: 'transfer_id and action are required.' });
  }

  await loadData();
  const transfer = dbStore.data.lead_transfers.find(t => t.id === transfer_id);
  if (!transfer) {
    return res.status(404).json({ status: 'ERROR', message: 'Transfer request not found.' });
  }

  if (action === 'APPROVE') {
    transfer.status = 'APPROVED';
    const lead = dbStore.data.leads.find(l => l.lead_number === transfer.lead_id);
    const reqUser = dbStore.data.users.find(u => u.full_name === transfer.requested_owner);
    if (lead && reqUser) {
      lead.assigned_employee_id = reqUser.id;
      lead.assigned_at = new Date().toISOString();
    }
  } else {
    transfer.status = 'REJECTED';
  }

  saveData();

  logAudit(req.user?.id || null, `LEAD_TRANSFER_${action}`, 'CRM', `Transfer request ${transfer_id} ${action}D`, req.ip);

  return res.json({
    status: 'SUCCESS',
    message: `Lead transfer request ${action.toLowerCase()}d successfully.`
  });
}

// 7. Global Smart Search
export async function smartSearch(req: AuthRequest, res: Response) {
  const { q } = req.query;
  if (!q || typeof q !== 'string') {
    return res.status(400).json({ status: 'ERROR', message: 'Query parameter q is required.' });
  }

  await loadData();
  const queryStr = q.toLowerCase();

  const matchingCustomers = dbStore.data.customers.filter(c => 
    c.customer_number.toLowerCase().includes(queryStr) ||
    c.full_name.toLowerCase().includes(queryStr) ||
    (c.mobile && c.mobile.includes(queryStr))
  );

  const matchingLeads = dbStore.data.leads.filter(l => 
    l.lead_number.toLowerCase().includes(queryStr) ||
    l.source.toLowerCase().includes(queryStr)
  );

  return res.json({
    status: 'SUCCESS',
    query: q,
    data: {
      customers: matchingCustomers,
      leads: matchingLeads
    }
  });
}

import { 
  syncToMongoDB, loadDataFromMongoDB, UserModel, PropertyModel, DeveloperModel, 
  CustomerModel, LeadModel, AgreementModel, ProjectVisitAgreementModel, CostSheetModel, 
  InvoiceModel, SiteVisitModel, FollowupModel, MatchingRequestModel, SourcingRequestModel, VisitFeedbackModel, RecycleBinModel,
  AgencyBankDetailModel, getCountersSnapshot, reserveNextSequenceCodes, VALID_SEQUENCE_TYPES, SequenceType
} from '../db/mongoPersistence.js';
import { resolveAndPersistLocationAsync, cleanAddressText, isGenericLocation } from '../utils/locationResolver.js';

let lastAtlasBackgroundSync = 0;
let isAtlasBackgroundSyncing = false;
let lastLiveOverlayRefreshMs = 0;
let lastCrmWriteAt = 0;
const LIVE_OVERLAY_TTL_MS = 10000; // Serve warm RAM cache for 10s between live Atlas overlay refreshes

export function invalidateCrmSyncCache() {
  lastLiveOverlayRefreshMs = 0;
  lastAtlasBackgroundSync = 0;
}

export function markCrmSyncCacheFresh() {
  const now = Date.now();
  lastLiveOverlayRefreshMs = now;
  lastAtlasBackgroundSync = now;
  lastCrmWriteAt = now;
}

export async function getMongoDBSync(req: AuthRequest, res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  const force = req.query?.force === 'true' || req.query?.refresh === 'true';
  const scope = String(req.query?.scope || '').trim().toLowerCase();

  // Lightweight live leads polling endpoint (directly from MongoDB Atlas, zero RAM cache)
  if (scope === 'leads') {
    try {
      if (mongoose.connection.readyState === 1) {
        const [freshLeads, freshRecycled] = await Promise.all([
          LeadModel.find({}).sort({ created_at: -1 }).lean(),
          RecycleBinModel.find({}).lean()
        ]);
        const recycledLeadIds = new Set<string>();
        (freshRecycled || []).forEach((r: any) => {
          const cat = String(r?.category || r?.type || '').toLowerCase();
          if (cat.includes('lead')) {
            [r.id, r.lead_number, r.originalData?.id, r.originalData?.lead_number]
              .map((v: any) => String(v || '').trim().toLowerCase())
              .filter(Boolean)
              .forEach((v: string) => recycledLeadIds.add(v));
          }
        });
        (dbStore.data as any).recycled_items = freshRecycled || [];
        dbStore.data.leads = (freshLeads || []).filter((l: any) => {
          if (!l || typeof l !== 'object') return false;
          if (l.is_test === true || l.is_demo === true || l.is_dummy === true || l.test_record === true) return false;
          const lid = String(l.id || '').trim().toLowerCase();
          const lnum = String(l.lead_number || '').trim().toLowerCase();
          if (lid && recycledLeadIds.has(lid)) return false;
          if (lnum && recycledLeadIds.has(lnum)) return false;
          return true;
        }) as any;
      }
    } catch (_e) {}

    return res.json({
      status: 'SUCCESS',
      data: {
        leads: dbStore.data.leads || [],
        recycled_items: (dbStore.data as any).recycled_items || []
      }
    });
  }

  // HIGH-PERFORMANCE SERVING: Serve warm RAM cache (with 10s live Atlas overlay TTL to avoid 2s TTFB on every fetch)
  if (!force && dbStore.data && Array.isArray(dbStore.data.properties) && dbStore.data.properties.length > 0) {
    const overlayNow = Date.now();
    if (overlayNow - lastLiveOverlayRefreshMs >= LIVE_OVERLAY_TTL_MS) {
      lastLiveOverlayRefreshMs = overlayNow;
      const overlayStartedAt = Date.now();
      try {
        const [freshBankDetails, freshLeads, freshRecycled, freshUsers, freshSiteVisits, freshFollowups, freshSourcing, freshMatching] = await Promise.all([
          AgencyBankDetailModel.find({}).lean(),
          mongoose.connection.readyState === 1 ? LeadModel.find({}).sort({ created_at: -1 }).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? RecycleBinModel.find({}).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? UserModel.find({}).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? SiteVisitModel.find({}).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? FollowupModel.find({}).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? SourcingRequestModel.find({}).lean() : Promise.resolve(null),
          mongoose.connection.readyState === 1 ? MatchingRequestModel.find({}).lean() : Promise.resolve(null)
        ]);
        if (lastCrmWriteAt <= overlayStartedAt) {
          if (Array.isArray(freshUsers) && freshUsers.length > 0) {
            dbStore.data.users = freshUsers as any;
          }
          if (Array.isArray(freshSiteVisits)) {
            dbStore.data.site_visits = freshSiteVisits as any;
          }
          if (Array.isArray(freshFollowups)) {
            dbStore.data.followups = freshFollowups as any;
          }
          if (Array.isArray(freshSourcing)) {
            (dbStore.data as any).sourcing_requests = freshSourcing as any;
          }
          if (Array.isArray(freshMatching)) {
            (dbStore.data as any).matching_requests = freshMatching as any;
          }
          if (Array.isArray(freshBankDetails) && freshBankDetails.length > 0) {
            (dbStore.data as any).agency_bank_details = freshBankDetails;
            (dbStore.data as any).bank_details = freshBankDetails;
          }
          if (Array.isArray(freshRecycled)) {
            (dbStore.data as any).recycled_items = freshRecycled;
          }
        }
        if (Array.isArray(freshLeads)) {
          const recycledLeadIds = new Set<string>();
          const recycledSource = Array.isArray(freshRecycled)
            ? freshRecycled
            : (Array.isArray((dbStore.data as any).recycled_items) ? (dbStore.data as any).recycled_items : []);
          recycledSource.forEach((r: any) => {
            const cat = String(r?.category || r?.type || '').toLowerCase();
            if (cat.includes('lead')) {
              [r.id, r.lead_number, r.originalData?.id, r.originalData?.lead_number]
                .map((v: any) => String(v || '').trim().toLowerCase())
                .filter(Boolean)
                .forEach((v: string) => recycledLeadIds.add(v));
            }
          });
          dbStore.data.leads = freshLeads.filter((l: any) => {
            if (!l || typeof l !== 'object') return false;
            if (l.is_test === true || l.is_demo === true || l.is_dummy === true || l.test_record === true) return false;
            const lid = String(l.id || '').trim().toLowerCase();
            const lnum = String(l.lead_number || '').trim().toLowerCase();
            if (lid && recycledLeadIds.has(lid)) return false;
            if (lnum && recycledLeadIds.has(lnum)) return false;
            return true;
          }) as any;
        }
      } catch (_e) {}
    }

    const now = Date.now();
    // Non-blocking background sync every 60 seconds to ensure fresh data without holding up the user
    if (now - lastAtlasBackgroundSync > 60000 && !isAtlasBackgroundSyncing) {
      isAtlasBackgroundSyncing = true;
      const bgLoadStartedAt = Date.now();
      loadDataFromMongoDB().then((mongoData) => {
        if (lastCrmWriteAt > bgLoadStartedAt) {
          return; // Discard stale background snapshot if a CRM write occurred after load started
        }
        if (mongoData) {
          if (Array.isArray(mongoData.properties) && mongoData.properties.length > 0) {
            dbStore.data.properties = mongoData.properties as any;
          }
          if (Array.isArray(mongoData.users) && mongoData.users.length > 0) {
            dbStore.data.users = mongoData.users as any;
          }
          if (Array.isArray(mongoData.customers)) {
            dbStore.data.customers = mongoData.customers as any;
          }
          if (Array.isArray(mongoData.leads)) {
            dbStore.data.leads = mongoData.leads as any;
          }
          if (Array.isArray(mongoData.developers) && mongoData.developers.length > 0) {
            (dbStore.data as any).developers = mongoData.developers as any;
          }
          if (Array.isArray(mongoData.sourcing_requests)) {
            (dbStore.data as any).sourcing_requests = mongoData.sourcing_requests as any;
          }
          if (Array.isArray(mongoData.visit_feedbacks)) {
            (dbStore.data as any).visit_feedbacks = mongoData.visit_feedbacks as any;
          }
          if (Array.isArray(mongoData.agency_bank_details)) {
            (dbStore.data as any).agency_bank_details = mongoData.agency_bank_details as any;
            (dbStore.data as any).bank_details = mongoData.agency_bank_details as any;
          }
          if (Array.isArray(mongoData.invoices)) {
            dbStore.data.invoices = mongoData.invoices as any;
          }
          if (Array.isArray(mongoData.cost_sheets)) {
            (dbStore.data as any).cost_sheets = mongoData.cost_sheets as any;
          }
          if (Array.isArray(mongoData.cost_sheet_shares)) {
            (dbStore.data as any).cost_sheet_shares = mongoData.cost_sheet_shares as any;
          }
          if (Array.isArray(mongoData.followups)) {
            dbStore.data.followups = mongoData.followups as any;
          }
          if (Array.isArray(mongoData.property_units)) {
            dbStore.data.property_units = mongoData.property_units as any;
          }
          if (mongoData.parking_stock_config) {
            (dbStore.data as any).parking_stock_config = mongoData.parking_stock_config;
          }
          if (mongoData.project_parking_stock) {
            (dbStore.data as any).project_parking_stock = mongoData.project_parking_stock;
          }
          if (Array.isArray(mongoData.role_permissions) && mongoData.role_permissions.length > 0) {
            dbStore.data.role_permissions = mongoData.role_permissions as any;
          }
          if (Array.isArray(mongoData.custom_roles)) {
            (dbStore.data as any).custom_roles = mongoData.custom_roles as any;
          }
          if (Array.isArray(mongoData.notifications)) {
            (dbStore.data as any).notifications = mongoData.notifications as any;
          }
          if (Array.isArray(mongoData.verified_dev_projects)) {
            (dbStore.data as any).verified_dev_projects = mongoData.verified_dev_projects as any;
          }
          if (Array.isArray(mongoData.bookings)) {
            dbStore.data.bookings = mongoData.bookings as any;
          }
          if (Array.isArray(mongoData.agreements)) {
            dbStore.data.agreements = mongoData.agreements as any;
          }
          if (Array.isArray(mongoData.pva_agreements)) {
            (dbStore.data as any).pva_agreements = mongoData.pva_agreements as any;
          }
          if (Array.isArray(mongoData.site_visits)) {
            dbStore.data.site_visits = mongoData.site_visits as any;
          }
          if (Array.isArray(mongoData.matching_requests)) {
            (dbStore.data as any).matching_requests = mongoData.matching_requests as any;
          }
          if (Array.isArray(mongoData.recycled_items)) {
            (dbStore.data as any).recycled_items = mongoData.recycled_items as any;
          }
          lastAtlasBackgroundSync = Date.now();
        }
      }).catch(() => {}).finally(() => {
        isAtlasBackgroundSyncing = false;
      });
    }

    const counters = await getCountersSnapshot(dbStore.data);
    return res.json({
      status: 'SUCCESS',
      data: {
        ...dbStore.data,
        counters
      }
    });
  }

  // Fallback for cold start or explicit forced refresh
  const mongoData = await loadDataFromMongoDB();
  const data = mongoData || dbStore.data;
  if (mongoData && Array.isArray(mongoData.users) && mongoData.users.length > 0) {
    dbStore.data.users = mongoData.users;
    data.users = mongoData.users;
  } else if (data && Array.isArray(dbStore.data.users) && dbStore.data.users.length > 0) {
    data.users = dbStore.data.users;
  }
  if (mongoData && Array.isArray(mongoData.properties) && mongoData.properties.length > 0) {
    dbStore.data.properties = mongoData.properties as any;
    data.properties = mongoData.properties as any;
  }
  if (mongoData && Array.isArray(mongoData.customers)) {
    dbStore.data.customers = mongoData.customers as any;
    data.customers = mongoData.customers as any;
  }
  if (mongoData && Array.isArray(mongoData.leads)) {
    dbStore.data.leads = mongoData.leads as any;
    data.leads = mongoData.leads as any;
  }
  if (mongoData && Array.isArray(mongoData.recycled_items)) {
    (dbStore.data as any).recycled_items = mongoData.recycled_items as any;
    (data as any).recycled_items = mongoData.recycled_items as any;
  }
  if (mongoData && Array.isArray(mongoData.agency_bank_details)) {
    (dbStore.data as any).agency_bank_details = mongoData.agency_bank_details;
    (dbStore.data as any).bank_details = mongoData.agency_bank_details;
    (data as any).agency_bank_details = mongoData.agency_bank_details;
    (data as any).bank_details = mongoData.agency_bank_details;
  }
  if (data && Array.isArray((dbStore.data as any).files)) {
    (data as any).files = (dbStore.data as any).files;
  }
  lastAtlasBackgroundSync = Date.now();
  return res.json({
    status: 'SUCCESS',
    data
  });
}

export async function syncMongoDB(req: AuthRequest, res: Response) {
  const payload = req.body;
  if (payload) {
    lastCrmWriteAt = Date.now();
    // FAST SINGLE-PROPERTY UPSERT PATH: Avoids 747-item diff/bulkWrite & blocking geocoding
    if (payload.upsert_property && typeof payload.upsert_property === 'object') {
      const rawProp = payload.upsert_property;
      const cleanProp: any = {
        ...rawProp,
        locality: cleanAddressText(rawProp.locality || ''),
        full_address: cleanAddressText(rawProp.full_address || rawProp.address || rawProp.locality || ''),
        address: cleanAddressText(rawProp.address || rawProp.full_address || rawProp.locality || '')
      };
      const targetId = String(cleanProp.id || '').trim().toLowerCase();
      const targetCode = String(cleanProp.property_code || cleanProp.code || '').trim().toLowerCase();

      if (!Array.isArray(dbStore.data.properties)) {
        dbStore.data.properties = [];
      }
      const existingIdx = dbStore.data.properties.findIndex((p: any) => {
        const pId = String(p?.id || '').trim().toLowerCase();
        const pCode = String(p?.property_code || p?.code || '').trim().toLowerCase();
        return (targetId && pId === targetId) || (targetCode && pCode === targetCode);
      });
      if (existingIdx >= 0) {
        dbStore.data.properties[existingIdx] = { ...dbStore.data.properties[existingIdx], ...cleanProp };
      } else {
        dbStore.data.properties.unshift(cleanProp);
      }
      dbStore.save();

      if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
          status: 'ERROR',
          message: 'MongoDB Atlas is not connected. Property could not be saved.'
        });
      }

      const filterOr: any[] = [];
      if (cleanProp.id) filterOr.push({ id: cleanProp.id });
      if (cleanProp.property_code) filterOr.push({ property_code: cleanProp.property_code });
      const filter = filterOr.length > 0 ? { $or: filterOr } : { id: cleanProp.id };
      const { _id, ...setFields } = cleanProp;
      await PropertyModel.updateOne(filter, { $set: setFields }, { upsert: true });

      // Non-blocking background address enrichment if location is still generic
      const needsResolve =
        isGenericLocation(cleanProp?.locality) ||
        isGenericLocation(cleanProp?.full_address || cleanProp?.address) ||
        String(cleanProp?.full_address || '').toLowerCase().includes('greater kolkata');
      if (needsResolve) {
        resolveAndPersistLocationAsync(cleanProp)
          .then(async (enriched) => {
            if (!enriched) return;
            if (Array.isArray(dbStore.data.properties)) {
              dbStore.data.properties = dbStore.data.properties.map((p: any) => {
                const pId = String(p?.id || '').trim().toLowerCase();
                const pCode = String(p?.property_code || p?.code || '').trim().toLowerCase();
                return ((targetId && pId === targetId) || (targetCode && pCode === targetCode))
                  ? { ...p, ...enriched }
                  : p;
              });
              dbStore.save();
            }
            if (mongoose.connection.readyState === 1) {
              const filterOr: any[] = [];
              if (enriched.id) filterOr.push({ id: enriched.id });
              if (enriched.property_code) filterOr.push({ property_code: enriched.property_code });
              if (filterOr.length > 0) {
                const { _id: _eid, ...enrichedSet } = enriched;
                await PropertyModel.updateOne({ $or: filterOr }, { $set: enrichedSet });
              }
            }
          })
          .catch(() => {});
      }

      markCrmSyncCacheFresh();

      return res.json({
        status: 'SUCCESS',
        message: 'Property saved to MongoDB Atlas',
        property: cleanProp,
        synced_at: new Date().toISOString()
      });
    }

    // FAST SINGLE-LEAD UPSERT PATH: Avoids full-array diff/bulkWrite when creating/updating one lead
    if (payload.upsert_lead && typeof payload.upsert_lead === 'object') {
      const rawLead = payload.upsert_lead;
      const cleanLead: any = {
        ...rawLead,
        updated_at: rawLead.updated_at || new Date().toISOString()
      };
      const targetId = String(cleanLead.id || '').trim().toLowerCase();
      const targetNum = String(cleanLead.lead_number || '').trim().toLowerCase();

      if (!Array.isArray(dbStore.data.leads)) {
        dbStore.data.leads = [];
      }
      const existingIdx = dbStore.data.leads.findIndex((l: any) => {
        const lId = String(l?.id || '').trim().toLowerCase();
        const lNum = String(l?.lead_number || '').trim().toLowerCase();
        return (targetId && lId === targetId) || (targetNum && lNum === targetNum);
      });
      if (existingIdx >= 0) {
        dbStore.data.leads[existingIdx] = { ...dbStore.data.leads[existingIdx], ...cleanLead };
      } else {
        dbStore.data.leads.unshift(cleanLead);
      }
      dbStore.save();

      if (mongoose.connection.readyState === 1) {
        const filterOr: any[] = [];
        if (cleanLead.id) filterOr.push({ id: cleanLead.id });
        if (cleanLead.lead_number) filterOr.push({ lead_number: cleanLead.lead_number });
        const filter = filterOr.length > 0 ? { $or: filterOr } : { id: cleanLead.id };
        const { _id, ...setFields } = cleanLead;
        await LeadModel.updateOne(filter, { $set: setFields }, { upsert: true });
      }

      markCrmSyncCacheFresh();

      return res.json({
        status: 'SUCCESS',
        message: 'Lead saved to MongoDB Atlas',
        lead: cleanLead,
        synced_at: new Date().toISOString()
      });
    }

    const isTestRecord = (rec: any) => {
      if (!rec || typeof rec !== 'object') return true;
      if (rec.is_test === true || rec.is_demo === true || rec.is_dummy === true || rec.test_record === true) {
        return true;
      }
      const name = (rec.name || rec.full_name || rec.customer_name || '').toString().trim();
      const mob = (rec.mobile || rec.phone || '').toString().trim();
      const num = (rec.customer_number || rec.lead_number || rec.id || rec.customer_id || '').toString().trim();
      if (!name && !mob && !num) return true;
      return false;
    };

    // Keep snapshots of existing in-memory collections BEFORE mutation for universal smart delta persistence
    const prevProperties = Array.isArray(dbStore.data.properties) ? [...dbStore.data.properties] : [];
    const prevSnapshots: Record<string, any[]> = {
      customers: Array.isArray(dbStore.data.customers) ? [...dbStore.data.customers] : [],
      leads: Array.isArray(dbStore.data.leads) ? [...dbStore.data.leads] : [],
      bookings: Array.isArray(dbStore.data.bookings) ? [...dbStore.data.bookings] : [],
      invoices: Array.isArray(dbStore.data.invoices) ? [...dbStore.data.invoices] : [],
      agreements: Array.isArray(dbStore.data.agreements) ? [...dbStore.data.agreements] : [],
      site_visits: Array.isArray(dbStore.data.site_visits) ? [...dbStore.data.site_visits] : [],
      cost_sheets: Array.isArray((dbStore.data as any).cost_sheets) ? [...(dbStore.data as any).cost_sheets] : [],
      cost_sheet_shares: Array.isArray((dbStore.data as any).cost_sheet_shares) ? [...(dbStore.data as any).cost_sheet_shares] : [],
      followups: Array.isArray(dbStore.data.followups) ? [...dbStore.data.followups] : [],
      property_units: Array.isArray(dbStore.data.property_units) ? [...dbStore.data.property_units] : [],
      role_permissions: Array.isArray(dbStore.data.role_permissions) ? [...dbStore.data.role_permissions] : [],
      custom_roles: Array.isArray((dbStore.data as any).custom_roles) ? [...(dbStore.data as any).custom_roles] : [],
      notifications: Array.isArray((dbStore.data as any).notifications) ? [...(dbStore.data as any).notifications] : [],
      matching_requests: Array.isArray((dbStore.data as any).matching_requests) ? [...(dbStore.data as any).matching_requests] : [],
      pva_agreements: Array.isArray((dbStore.data as any).pva_agreements) ? [...(dbStore.data as any).pva_agreements] : [],
      sourcing_requests: Array.isArray((dbStore.data as any).sourcing_requests) ? [...(dbStore.data as any).sourcing_requests] : [],
      visit_feedbacks: Array.isArray((dbStore.data as any).visit_feedbacks) ? [...(dbStore.data as any).visit_feedbacks] : [],
      developers: Array.isArray((dbStore.data as any).developers) ? [...(dbStore.data as any).developers] : [],
      verified_dev_projects: Array.isArray((dbStore.data as any).verified_dev_projects) ? [...(dbStore.data as any).verified_dev_projects] : [],
      rating_invites: Array.isArray((dbStore.data as any).rating_invites) ? [...(dbStore.data as any).rating_invites] : [],
      recycled_items: Array.isArray((dbStore.data as any).recycled_items) ? [...(dbStore.data as any).recycled_items] : [],
      files: Array.isArray((dbStore.data as any).files) ? [...(dbStore.data as any).files] : []
    };

    if (Array.isArray(payload.leads)) {
      const incomingLeads = payload.leads.filter((l: any) => !isTestRecord(l));
      if (payload._allowFullReset === true) {
        dbStore.data.leads = incomingLeads;
      } else {
        // Non-destructive merge: preserve concurrent website/MongoDB leads missing from older client snapshots
        const explicitDeleteIds = new Set<string>();
        if (Array.isArray(payload.deleted_lead_ids)) {
          payload.deleted_lead_ids.forEach((v: any) => {
            const s = String(v || '').trim().toLowerCase();
            if (s) explicitDeleteIds.add(s);
          });
        }
        const recListForLeads = Array.isArray(payload.recycled_items)
          ? payload.recycled_items
          : (Array.isArray((dbStore.data as any).recycled_items) ? (dbStore.data as any).recycled_items : []);
        recListForLeads.forEach((r: any) => {
          const cat = String(r?.category || r?.type || '').toLowerCase();
          if (cat.includes('lead')) {
            [r.id, r.lead_number, r.originalData?.id, r.originalData?.lead_number]
              .map((v: any) => String(v || '').trim().toLowerCase())
              .filter(Boolean)
              .forEach((v: string) => explicitDeleteIds.add(v));
          }
        });

        let baseLeads: any[] = Array.isArray(dbStore.data.leads) ? [...dbStore.data.leads] : [];
        if (mongoose.connection.readyState === 1) {
          try {
            const dbLeads = await LeadModel.find({}).lean();
            if (Array.isArray(dbLeads) && dbLeads.length > 0) {
              baseLeads = dbLeads;
            }
          } catch (_e) {}
        }

        const mergedByKey = new Map<string, any>();
        const getLeadMergeKey = (l: any): string =>
          String(l?.lead_number || l?.id || '').trim().toUpperCase();

        baseLeads.forEach((l: any) => {
          if (!l || isTestRecord(l)) return;
          const lid = String(l.id || '').trim().toLowerCase();
          const lnum = String(l.lead_number || '').trim().toLowerCase();
          if ((lid && explicitDeleteIds.has(lid)) || (lnum && explicitDeleteIds.has(lnum))) return;
          const k = getLeadMergeKey(l);
          if (k) mergedByKey.set(k, l);
        });

        incomingLeads.forEach((l: any) => {
          const lid = String(l.id || '').trim().toLowerCase();
          const lnum = String(l.lead_number || '').trim().toLowerCase();
          if ((lid && explicitDeleteIds.has(lid)) || (lnum && explicitDeleteIds.has(lnum))) return;
          const k = getLeadMergeKey(l);
          if (k) {
            const prev = mergedByKey.get(k);
            mergedByKey.set(k, prev ? { ...prev, ...l } : l);
          }
        });

        const mergedLeads = Array.from(mergedByKey.values()).sort((a: any, b: any) => {
          const ta = new Date(a?.updated_at || a?.created_at || 0).getTime() || 0;
          const tb = new Date(b?.updated_at || b?.created_at || 0).getTime() || 0;
          return tb - ta;
        });

        dbStore.data.leads = mergedLeads;
        payload.leads = incomingLeads;
      }
    }
    if (Array.isArray(payload.properties)) dbStore.data.properties = payload.properties;
    if (Array.isArray(payload.customers)) {
      payload.customers = payload.customers.filter((c: any) => !isTestRecord(c));
      dbStore.data.customers = payload.customers;
    }
    if (Array.isArray(payload.agreements)) dbStore.data.agreements = payload.agreements;
    if (Array.isArray(payload.users) && payload.users.length > 0) {
      // Non-destructive merge so stale/partial client tabs never drop existing users from memory or MongoDB
      let baseUsers: any[] = Array.isArray(dbStore.data.users) ? [...dbStore.data.users] : [];
      if (mongoose.connection.readyState === 1) {
        try {
          const mongoUsers = await UserModel.find({}).lean();
          if (Array.isArray(mongoUsers) && mongoUsers.length > 0) {
            baseUsers = mongoUsers;
          }
        } catch (_e) {}
      }
      const userMap = new Map<string, any>();
      const getUserMergeKey = (u: any) => String(u?.id || u?.email || u?.username || '').trim().toLowerCase();
      baseUsers.forEach((u: any) => {
        const k = getUserMergeKey(u);
        if (k) userMap.set(k, u);
      });
      payload.users.forEach((u: any) => {
        const k = getUserMergeKey(u);
        if (k) {
          const prev = userMap.get(k);
          userMap.set(k, prev ? { ...prev, ...u } : u);
        }
      });
      dbStore.data.users = Array.from(userMap.values());
    }
    if (Array.isArray(payload.teams)) dbStore.data.teams = payload.teams;
    if (Array.isArray(payload.branches)) dbStore.data.branches = payload.branches;
    if (Array.isArray(payload.invoices)) dbStore.data.invoices = payload.invoices;
    if (Array.isArray(payload.bookings)) dbStore.data.bookings = payload.bookings;
    const incomingVisits = Array.isArray(payload.site_visits)
      ? payload.site_visits
      : (Array.isArray(payload.scheduledVisits)
        ? payload.scheduledVisits
        : (Array.isArray(payload.scheduled_visits) ? payload.scheduled_visits : null));
    if (Array.isArray(incomingVisits)) {
      if (payload._allowFullReset === true) {
        dbStore.data.site_visits = incomingVisits;
        payload.site_visits = incomingVisits;
      } else {
        const delVisitSet = new Set<string>(
          (Array.isArray(payload.deleted_visit_ids) ? payload.deleted_visit_ids : [])
            .map((x: any) => String(x || '').trim().toLowerCase())
            .filter(Boolean)
        );
        const getVisitKey = (v: any) => String(v?.visitId || v?.visitScheduleId || v?.visitPlanId || v?.site_visit_code || v?.id || '').trim().toLowerCase();
        const visitMap = new Map<string, any>();
        (Array.isArray(dbStore.data.site_visits) ? dbStore.data.site_visits : []).forEach((v: any) => {
          const k = getVisitKey(v);
          if (k && !delVisitSet.has(k)) visitMap.set(k, v);
        });
        incomingVisits.forEach((v: any) => {
          const k = getVisitKey(v);
          if (k && !delVisitSet.has(k)) {
            const prev = visitMap.get(k);
            visitMap.set(k, prev ? { ...prev, ...v } : v);
          }
        });
        const mergedVisits = Array.from(visitMap.values());
        dbStore.data.site_visits = mergedVisits;
        payload.site_visits = incomingVisits;
      }
    } else if (Array.isArray(payload.deleted_visit_ids) && payload.deleted_visit_ids.length > 0) {
      const delVisitSet = new Set<string>(
        payload.deleted_visit_ids.map((x: any) => String(x || '').trim().toLowerCase()).filter(Boolean)
      );
      dbStore.data.site_visits = (Array.isArray(dbStore.data.site_visits) ? dbStore.data.site_visits : []).filter((v: any) => {
        const k = String(v?.visitId || v?.visitScheduleId || v?.visitPlanId || v?.site_visit_code || v?.id || '').trim().toLowerCase();
        return !k || !delVisitSet.has(k);
      });
    }
    if (Array.isArray(payload.cost_sheets)) (dbStore.data as any).cost_sheets = payload.cost_sheets;
    if (Array.isArray(payload.cost_sheet_shares)) (dbStore.data as any).cost_sheet_shares = payload.cost_sheet_shares;
    if (Array.isArray(payload.followups)) {
      if (payload._allowFullReset === true) {
        dbStore.data.followups = payload.followups;
      } else {
        const delFollowSet = new Set<string>(
          (Array.isArray(payload.deleted_followup_ids) ? payload.deleted_followup_ids : [])
            .map((x: any) => String(x || '').trim().toLowerCase())
            .filter(Boolean)
        );
        const folMap = new Map<string, any>();
        (Array.isArray(dbStore.data.followups) ? dbStore.data.followups : []).forEach((f: any) => {
          const k = String(f?.id || f?._id || '').trim().toLowerCase();
          if (k && !delFollowSet.has(k)) folMap.set(k, f);
        });
        payload.followups.forEach((f: any) => {
          const k = String(f?.id || f?._id || '').trim().toLowerCase();
          if (k && !delFollowSet.has(k)) {
            const prev = folMap.get(k);
            folMap.set(k, prev ? { ...prev, ...f } : f);
          }
        });
        dbStore.data.followups = Array.from(folMap.values());
      }
    } else if (Array.isArray(payload.deleted_followup_ids) && payload.deleted_followup_ids.length > 0) {
      const delFollowSet = new Set<string>(
        payload.deleted_followup_ids.map((x: any) => String(x || '').trim().toLowerCase()).filter(Boolean)
      );
      dbStore.data.followups = (Array.isArray(dbStore.data.followups) ? dbStore.data.followups : []).filter((f: any) => {
        const k = String(f?.id || f?._id || '').trim().toLowerCase();
        return !k || !delFollowSet.has(k);
      });
    }
    if (Array.isArray(payload.property_units)) dbStore.data.property_units = payload.property_units;
    if (payload.parking_stock_config && typeof payload.parking_stock_config === 'object') {
      (dbStore.data as any).parking_stock_config = payload.parking_stock_config;
    }
    if (payload.project_parking_stock && typeof payload.project_parking_stock === 'object') {
      (dbStore.data as any).project_parking_stock = payload.project_parking_stock;
    }
    if (Array.isArray(payload.role_permissions)) dbStore.data.role_permissions = payload.role_permissions;
    if (Array.isArray(payload.custom_roles)) (dbStore.data as any).custom_roles = payload.custom_roles;
    if (Array.isArray(payload.notifications)) (dbStore.data as any).notifications = payload.notifications;
    if (Array.isArray(payload.matching_requests)) (dbStore.data as any).matching_requests = payload.matching_requests;
    if (Array.isArray(payload.pva_agreements)) (dbStore.data as any).pva_agreements = payload.pva_agreements;
    if (Array.isArray(payload.project_visit_agreements)) (dbStore.data as any).pva_agreements = payload.project_visit_agreements;
    if (Array.isArray(payload.sourcing_requests)) (dbStore.data as any).sourcing_requests = payload.sourcing_requests;
    if (Array.isArray(payload.visit_feedbacks)) (dbStore.data as any).visit_feedbacks = payload.visit_feedbacks;
    if (Array.isArray(payload.developers)) (dbStore.data as any).developers = payload.developers;
    if (Array.isArray(payload.verified_dev_projects)) (dbStore.data as any).verified_dev_projects = payload.verified_dev_projects;
    if (Array.isArray(payload.rating_invites)) (dbStore.data as any).rating_invites = payload.rating_invites;
    if (Array.isArray(payload.files)) (dbStore.data as any).files = payload.files;
    if (Array.isArray(payload.agency_bank_details) || Array.isArray(payload.bank_details)) {
      const bList = payload.agency_bank_details || payload.bank_details;
      (dbStore.data as any).agency_bank_details = bList;
      (dbStore.data as any).bank_details = bList;
      payload.agency_bank_details = bList;
      payload.bank_details = bList;
    }
    if (Array.isArray(payload.recycled_items)) {
      (dbStore.data as any).recycled_items = payload.recycled_items;
      const recPropSet = new Set<string>();
      const recCustSet = new Set<string>();
      const recLeadSet = new Set<string>();
      const recVisitSet = new Set<string>();
      const recDevSet = new Set<string>();
      payload.recycled_items.forEach((r: any) => {
        const orig = r.originalData || {};
        const catLow = String(r.category || '').toLowerCase();
        if (r.category === 'Developer') {
          if (r.id) recDevSet.add(String(r.id).toLowerCase());
          if (orig.id) recDevSet.add(String(orig.id).toLowerCase());
          if (orig.name) recDevSet.add(String(orig.name).toLowerCase());
        }
        if (r.category === 'Project' || r.category === 'Property') {
          if (r.id) recPropSet.add(String(r.id).toLowerCase());
          if (orig.property_code) recPropSet.add(String(orig.property_code).toLowerCase());
          if (orig.code) recPropSet.add(String(orig.code).toLowerCase());
          if (orig.id) recPropSet.add(String(orig.id).toLowerCase());
        }
        if (catLow.includes('lead')) {
          if (r.id) recLeadSet.add(String(r.id).toLowerCase());
          if (r.lead_number) recLeadSet.add(String(r.lead_number).toLowerCase());
          if (orig.id) recLeadSet.add(String(orig.id).toLowerCase());
          if (orig.lead_number) recLeadSet.add(String(orig.lead_number).toLowerCase());
        }
        if (r.category === 'Customer') {
          if (r.id) recCustSet.add(String(r.id).toLowerCase());
          if (orig.id) recCustSet.add(String(orig.id).toLowerCase());
          if (orig.customer_number) recCustSet.add(String(orig.customer_number).toLowerCase());
          if (orig.customerNumber) recCustSet.add(String(orig.customerNumber).toLowerCase());
        }
        if (r.category === 'Visit Management') {
          const addVId = (val?: string) => {
            if (!val || typeof val !== 'string') return;
            const t = val.trim().toLowerCase();
            if (!t) return;
            recVisitSet.add(t);
            if (t.startsWith('cost-sheet-')) recVisitSet.add(t.replace('cost-sheet-', 'srm-vs-'));
            if (t.startsWith('srm-vs-')) recVisitSet.add(t.replace('srm-vs-', 'cost-sheet-'));
          };
          addVId(r.id);
          addVId(orig.id);
          addVId(orig.visitId);
          addVId(orig.visitScheduleId);
          addVId(orig.visitPlanId);
          addVId(orig.costSheetId);
        }
      });
      if (Array.isArray(dbStore.data.site_visits) && recVisitSet.size > 0) {
        dbStore.data.site_visits = dbStore.data.site_visits.filter((v: any) => {
          const vId = String(v.visitId || v.visitScheduleId || v.visitPlanId || v.id || '').toLowerCase().trim();
          const csId = String(v.costSheetId || '').toLowerCase().trim();
          if (recVisitSet.has(vId) || (csId && recVisitSet.has(csId))) return false;
          return true;
        });
      }
      if (Array.isArray(dbStore.data.properties)) {
        dbStore.data.properties = dbStore.data.properties.filter((p: any) => {
          const pCode = String(p.property_code || p.code || '').toLowerCase();
          const pId = String(p.id || p._id || '').toLowerCase();
          return !recPropSet.has(pCode) && !recPropSet.has(pId);
        });
      }
      if (Array.isArray(dbStore.data.leads) && recLeadSet.size > 0) {
        dbStore.data.leads = dbStore.data.leads.filter((l: any) => {
          const lNum = String(l.lead_number || '').toLowerCase();
          const lId = String(l.id || l._id || '').toLowerCase();
          return !recLeadSet.has(lNum) && !recLeadSet.has(lId);
        });
      }
      if (Array.isArray(dbStore.data.customers)) {
        dbStore.data.customers = dbStore.data.customers.filter((c: any) => {
          const cNum = String(c.customer_number || c.customerNumber || '').toLowerCase();
          const cId = String(c.id || c._id || '').toLowerCase();
          return !recCustSet.has(cNum) && !recCustSet.has(cId);
        });
      }
      if (Array.isArray((dbStore.data as any).developers) && recDevSet.size > 0) {
        (dbStore.data as any).developers = (dbStore.data as any).developers.filter((d: any) => {
          const dId = String(d.id || d._id || '').toLowerCase();
          const dName = String(d.name || '').toLowerCase();
          return !recDevSet.has(dId) && !recDevSet.has(dName);
        });
      }
    }

    // Persist full in-memory data to local disk store immediately
    dbStore.save();

    // UNIVERSAL SMART DELTA CLUSTER WRITE:
    // Only send new or changed records to MongoDB Atlas across ALL CRM collections
    const mongoPayload: any = { ...payload };
    const deltaCollections: string[] = [];
    let anyNewRecordAcrossCollections = false;
    if (Array.isArray(payload.agency_bank_details) || Array.isArray(payload.bank_details)) {
      mongoPayload._syncBankDetails = true;
    }

    const computeCollectionDelta = (
      incoming: any[],
      previous: any[],
      getKey: (item: any) => string
    ): { delta: any[]; isFiltered: boolean; hasNewRecord: boolean } => {
      if (!Array.isArray(previous) || previous.length === 0) {
        return { delta: incoming, isFiltered: false, hasNewRecord: incoming.length > 0 };
      }
      const prevMap = new Map<string, any>();
      for (const item of previous) {
        const k = getKey(item);
        if (k) prevMap.set(k, item);
      }
      let hasNewRecord = false;
      const delta: any[] = [];
      for (const item of incoming) {
        const k = getKey(item);
        if (!k) {
          delta.push(item);
          hasNewRecord = true;
          continue;
        }
        const prev = prevMap.get(k);
        if (!prev) {
          delta.push(item);
          hasNewRecord = true;
          continue;
        }
        const nextTs = item.updated_at || item.updatedAt;
        const prevTs = prev.updated_at || prev.updatedAt;
        if (nextTs && prevTs && nextTs !== prevTs) {
          delta.push(item);
          continue;
        }
        if (JSON.stringify(item) !== JSON.stringify(prev)) {
          delta.push(item);
        }
      }
      return { delta, isFiltered: delta.length < incoming.length, hasNewRecord };
    };

    if (!payload.sync_all && payload._allowFullReset !== true) {
      const deltaSpecs: Array<{ key: string; getKey: (r: any) => string; allowDeleteSkip?: boolean }> = [
        { key: 'customers', getKey: (r) => String(r?.customer_number || r?.customerNumber || r?.id || '').trim().toUpperCase() },
        { key: 'leads', getKey: (r) => String(r?.lead_number || r?.id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'bookings', getKey: (r) => String(r?.booking_code || r?.id || '').trim().toUpperCase() },
        { key: 'invoices', getKey: (r) => String(r?.invoice_number || r?.id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'agreements', getKey: (r) => String(r?.agreement_code || r?.id || '').trim().toUpperCase() },
        { key: 'site_visits', getKey: (r) => String(r?.visitId || r?.visitScheduleId || r?.site_visit_code || r?.id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'cost_sheets', getKey: (r) => String(r?.costSheetId || r?.id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'cost_sheet_shares', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase() },
        { key: 'followups', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'property_units', getKey: (r) => String(r?.id || r?.unit_code || r?._id || '').trim().toUpperCase() },
        { key: 'role_permissions', getKey: (r) => String(r?.role_key || r?.role_code || r?.id || '').trim().toUpperCase() },
        { key: 'custom_roles', getKey: (r) => String(r?.key || r?.id || '').trim().toUpperCase() },
        { key: 'notifications', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase() },
        { key: 'matching_requests', getKey: (r) => String(r?.matchingId || r?.requestId || r?.id || '').trim().toUpperCase() },
        { key: 'pva_agreements', getKey: (r) => String(r?.projectVisitAgreementId || r?.id || '').trim().toUpperCase() },
        { key: 'sourcing_requests', getKey: (r) => String(r?.requestId || r?.id || '').trim().toUpperCase() },
        { key: 'visit_feedbacks', getKey: (r) => String(r?.id || r?.visitId || '').trim().toUpperCase() },
        { key: 'developers', getKey: (r) => String(r?.id || r?.name || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'verified_dev_projects', getKey: (r) => String(r?.key || `${String(r?.developer || '').toLowerCase().trim()}:::${String(r?.project || '').toLowerCase().trim()}`).trim().toUpperCase() },
        { key: 'rating_invites', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase(), allowDeleteSkip: true },
        { key: 'recycled_items', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase() },
        { key: 'files', getKey: (r) => String(r?.id || r?._id || '').trim().toUpperCase() }
      ];

      for (const spec of deltaSpecs) {
        const incomingArr = mongoPayload[spec.key];
        const prevArr = prevSnapshots[spec.key];
        if (!Array.isArray(incomingArr) || !Array.isArray(prevArr) || prevArr.length === 0) {
          if (Array.isArray(incomingArr) && incomingArr.length > 0) anyNewRecordAcrossCollections = true;
          continue;
        }
        // Only apply delta filtering when no items were removed (or for collections using explicit delete IDs)
        const noRemovals = spec.allowDeleteSkip === true || incomingArr.length >= prevArr.length;
        if (!noRemovals) {
          anyNewRecordAcrossCollections = true;
          continue;
        }
        const { delta, isFiltered, hasNewRecord } = computeCollectionDelta(incomingArr, prevArr, spec.getKey);
        if (hasNewRecord) anyNewRecordAcrossCollections = true;
        if (delta.length === 0) {
          delete mongoPayload[spec.key];
        } else if (isFiltered) {
          mongoPayload[spec.key] = delta;
          deltaCollections.push(spec.key);
        } else if (incomingArr.length === prevArr.length) {
          // Safe guard: same length means pure update, never run $nin deleteMany
          deltaCollections.push(spec.key);
        }
      }
    } else {
      anyNewRecordAcrossCollections = true;
    }

    if (Array.isArray(payload.properties) && prevProperties.length > 0 && !payload.sync_all) {
      const prevMap = new Map<string, any>();
      prevProperties.forEach((p: any) => {
        const k = String(p.property_code || p.code || p.id || '').trim().toUpperCase();
        if (k) prevMap.set(k, p);
      });

      const deltaProps = payload.properties.filter((p: any) => {
        const k = String(p.property_code || p.code || p.id || '').trim().toUpperCase();
        if (!k) return true;
        const prev = prevMap.get(k);
        if (!prev) {
          anyNewRecordAcrossCollections = true;
          return true;
        }
        if (p.updated_at && prev.updated_at && p.updated_at !== prev.updated_at) return true;
        if (p.final_price !== prev.final_price) return true;
        if (p.status !== prev.status) return true;
        if (p.title !== prev.title) return true;
        if (p.carpet_area !== prev.carpet_area) return true;
        if (p.super_builtup_area !== prev.super_builtup_area) return true;
        if (p.parking_price !== prev.parking_price) return true;
        if (p.price_sqft !== prev.price_sqft) return true;
        if (p.project_id !== prev.project_id) return true;
        if (p.total_base_price_with_other_charges !== prev.total_base_price_with_other_charges) return true;
        return JSON.stringify(p) !== JSON.stringify(prev);
      });

      const currentKeys = new Set(payload.properties.map((p: any) => String(p.property_code || p.code || p.id || '').trim().toUpperCase()).filter(Boolean));
      const explicitPropDeleteSet = new Set<string>();
      if (Array.isArray(payload.deleted_property_ids)) {
        payload.deleted_property_ids.forEach((v: any) => {
          const s = String(v || '').trim().toUpperCase();
          if (s) explicitPropDeleteSet.add(s);
        });
      }
      if (Array.isArray(payload.recycled_items)) {
        payload.recycled_items.forEach((r: any) => {
          const cat = String(r?.category || r?.type || '').toLowerCase();
          if (cat === 'property' || cat === 'project') {
            [r.id, r.originalData?.property_code, r.originalData?.code, r.originalData?.id]
              .map((v: any) => String(v || '').trim().toUpperCase())
              .filter(Boolean)
              .forEach((s: string) => explicitPropDeleteSet.add(s));
          }
        });
      }

      const removedCodes = (payload._allowFullReset === true || explicitPropDeleteSet.size > 0)
        ? prevProperties
            .map((p: any) => String(p.property_code || p.code || p.id || '').trim())
            .filter(k => k && !currentKeys.has(k.toUpperCase()) && (payload._allowFullReset === true || explicitPropDeleteSet.has(k.toUpperCase())))
        : [];

      if (removedCodes.length > 0) {
        PropertyModel.deleteMany({
          $or: [
            { property_code: { $in: removedCodes } },
            { id: { $in: removedCodes } }
          ]
        }).catch((e: any) => console.warn('Remove deleted properties note:', e.message));
      }

      if (deltaProps.length === 0) {
        delete mongoPayload.properties;
      } else if (deltaProps.length < payload.properties.length) {
        mongoPayload.properties = deltaProps;
        deltaCollections.push('properties');
      }
    }

    mongoPayload._deltaCollections = deltaCollections;
    if (!anyNewRecordAcrossCollections && payload._allowFullReset !== true) {
      mongoPayload._skipCounters = true;
    }

    // Collect candidates for non-blocking background geocoding (never blocks user's Save response!)
    const propsToGeocode = Array.isArray(mongoPayload.properties)
      ? mongoPayload.properties.filter((p: any) =>
          isGenericLocation(p?.locality) ||
          isGenericLocation(p?.full_address || p?.address) ||
          String(p?.full_address || '').toLowerCase().includes('greater kolkata')
        )
      : [];
    const devsToGeocode = Array.isArray(mongoPayload.developers)
      ? mongoPayload.developers.filter((dev: any) =>
          dev && Array.isArray(dev.projects) && dev.projects.some((proj: any) =>
            proj && typeof proj === 'object' && (
              isGenericLocation(proj.locality) ||
              isGenericLocation(proj.full_address || proj.address) ||
              String(proj.full_address || '').toLowerCase().includes('greater kolkata')
            )
          )
        )
      : [];

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        status: 'ERROR',
        message: 'MongoDB Atlas is not connected. Changes could not be saved.'
      });
    }

    // Keep warm overlay & write timestamps current since dbStore.data already has latest writes
    markCrmSyncCacheFresh();

    const requireBlockingSync = payload.sync_all === true || payload._allowFullReset === true;
    if (requireBlockingSync) {
      await syncToMongoDB(mongoPayload);
    }

    // Respond immediately — run MongoDB Atlas bulkWrite & external geocoding in background
    res.json({
      status: 'SUCCESS',
      message: 'Data successfully synced with MongoDB Atlas Cluster & Database Store',
      synced_at: new Date().toISOString()
    });

    if (!requireBlockingSync) {
      setImmediate(async () => {
        try {
          await syncToMongoDB(mongoPayload);
        } catch (bgErr: any) {
          console.error('❌ Background MongoDB Sync Error:', bgErr?.message || bgErr);
        }
      });
    }

    if (propsToGeocode.length > 0 || devsToGeocode.length > 0) {
      setImmediate(async () => {
        try {
          if (propsToGeocode.length > 0) {
            const enrichedProps = await Promise.all(
              propsToGeocode.map((p: any) => resolveAndPersistLocationAsync(p).catch(() => null))
            );
            const propOps: any[] = [];
            for (const ep of enrichedProps) {
              if (!ep) continue;
              const filter = ep.property_code ? { property_code: String(ep.property_code) } : (ep.id ? { id: String(ep.id) } : null);
              if (!filter) continue;
              propOps.push({
                updateOne: {
                  filter,
                  update: {
                    $set: {
                      locality: ep.locality,
                      full_address: ep.full_address,
                      address: ep.address,
                      city: ep.city,
                      resolvedSearchText: ep.resolvedSearchText
                    }
                  }
                }
              });
            }
            if (propOps.length > 0 && mongoose.connection.readyState === 1) {
              await PropertyModel.bulkWrite(propOps, { ordered: false }).catch(() => {});
            }
          }

          if (devsToGeocode.length > 0) {
            const devOps: any[] = [];
            for (const dev of devsToGeocode) {
              const updatedProjects = await Promise.all(
                dev.projects.map(async (proj: any) => {
                  if (!proj || typeof proj !== 'object') return proj;
                  const needs =
                    isGenericLocation(proj.locality) ||
                    isGenericLocation(proj.full_address || proj.address) ||
                    String(proj.full_address || '').toLowerCase().includes('greater kolkata');
                  return needs ? await resolveAndPersistLocationAsync(proj).catch(() => proj) : proj;
                })
              );
              const filter = dev.id ? { id: String(dev.id) } : (dev.name ? { name: String(dev.name) } : null);
              if (filter) {
                devOps.push({
                  updateOne: {
                    filter,
                    update: { $set: { projects: updatedProjects } }
                  }
                });
              }
            }
            if (devOps.length > 0 && mongoose.connection.readyState === 1) {
              await DeveloperModel.bulkWrite(devOps, { ordered: false }).catch(() => {});
            }
          }
        } catch (bgErr: any) {
          console.warn('Background geocoding note:', bgErr?.message);
        }
      });
    }
    return;
  }
  return res.json({
    status: 'SUCCESS',
    message: 'Data successfully synced with MongoDB Atlas Cluster & Database Store',
    synced_at: new Date().toISOString()
  });
}

function extractItemIdentifiers(item: any): { ids: string[]; cleanTitle: string; isPropertyUnit: boolean } {
  const idsSet = new Set<string>();
  if (!item) return { ids: [], cleanTitle: '', isPropertyUnit: false };

  const rawItem = item.originalData || item;
  const isPropertyUnit = Boolean(
    rawItem.property_code ||
    item.property_code ||
    (typeof item.id === 'string' && item.id.startsWith('SRM-PROP-')) ||
    (typeof rawItem.code === 'string' && rawItem.code.startsWith('SRM-PROP-')) ||
    item.originalLocation === 'Property Master / Live Inventory'
  );

  const fields = isPropertyUnit
    ? [item.id, item._id, rawItem.id, rawItem._id, rawItem.property_code, item.property_code, rawItem.code, item.code]
    : [
        item.id, item._id, rawItem.id, rawItem._id,
        item.property_code, item.code, item.project_id, item.propertyId, item.projectId,
        rawItem.property_code, rawItem.code, rawItem.project_id,
        item.lead_number, rawItem.lead_number,
        item.customer_number, rawItem.customer_number, rawItem.customerNumber, rawItem.customerId,
        item.booking_code, rawItem.booking_code,
        item.agreement_code, rawItem.agreement_code,
        item.invoice_number, rawItem.invoice_number,
        item.costSheetId, rawItem.costSheetId,
        item.visitId, rawItem.visitId,
        item.visitScheduleId, rawItem.visitScheduleId,
        item.visitPlanId, rawItem.visitPlanId,
        item.record_id, item.itemId, rawItem.record_id,
        rawItem.requestId, rawItem.matchingId
      ];

  fields.forEach(f => {
    if (f !== undefined && f !== null) {
      const s = String(f).trim();
      if (s) idsSet.add(s);
    }
  });

  const mob = String(rawItem.mobile || rawItem.phone || item.mobile || item.phone || '').replace(/\D/g, '');
  if (mob && mob.length >= 7) {
    idsSet.add(mob);
    idsSet.add(mob.slice(-10));
  }

  const rawTitle = String(
    rawItem.name || rawItem.full_name || rawItem.customer_name ||
    item.record_title || item.title || item.projectTitle || item.propertyTitle || item.name || item.full_name || ''
  ).trim();

  let cleanTitle = rawTitle.replace(/^(Customer|Lead|Property|Project|Booking|Agreement|Invoice)\s*-\s*/i, '');
  const match = cleanTitle.match(/^([^(]+)/);
  if (match && match[1]) {
    cleanTitle = match[1].trim();
  }

  const bracketMatch = rawTitle.match(/\(([^)]+)\)/);
  if (bracketMatch && bracketMatch[1]) {
    const extracted = bracketMatch[1].trim();
    if (extracted) {
      idsSet.add(extracted);
      idsSet.add(extracted.toLowerCase());
      idsSet.add(extracted.toUpperCase());
    }
  }

  return {
    ids: Array.from(idsSet),
    cleanTitle,
    isPropertyUnit
  };
}

export async function purgeSingleItemFromDB(item: any) {
  if (item && item.id) {
    try {
      await RecycleBinModel.deleteMany({ id: item.id });
      if (Array.isArray((dbStore.data as any).recycled_items)) {
        (dbStore.data as any).recycled_items = (dbStore.data as any).recycled_items.filter((r: any) => r.id !== item.id);
      }
    } catch (e) {}
  }
  if (!item) return;
  const { ids, cleanTitle, isPropertyUnit } = extractItemIdentifiers(item);
  const cat = String(item.category || item.record_category || '').toLowerCase();

  const titleRegex = (!isPropertyUnit && cleanTitle.length >= 3)
    ? new RegExp(cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    : null;

  const orConditions: any[] = [];
  ids.forEach(id => {
    orConditions.push({ id });
    if (/^[0-9a-fA-F]{24}$/.test(String(id))) { orConditions.push({ _id: id }); }
    orConditions.push({ property_code: id });
    orConditions.push({ code: id });
    if (!isPropertyUnit) {
      orConditions.push({ project_id: id });
    }
    orConditions.push({ lead_number: id });
    orConditions.push({ customer_number: id });
    orConditions.push({ requestId: id });
    orConditions.push({ matchingId: id });
    orConditions.push({ customerNumber: id });
    orConditions.push({ customerName: id });
    orConditions.push({ mobile: id });
    orConditions.push({ phone: id });
    orConditions.push({ booking_code: id });
    orConditions.push({ agreement_code: id });
    orConditions.push({ invoice_number: id });
    orConditions.push({ costSheetId: id });
    orConditions.push({ visitId: id });
    orConditions.push({ visitScheduleId: id });
    orConditions.push({ visitPlanId: id });
  });

  if (titleRegex) {
    orConditions.push({ title: titleRegex });
    orConditions.push({ name: titleRegex });
    orConditions.push({ full_name: titleRegex });
    orConditions.push({ customerName: titleRegex });
    orConditions.push({ customer_name: titleRegex });
  }

  if (orConditions.length === 0) return;

  const query = { $or: orConditions };

  try {
    // 1. Permanently delete from PropertyModel
    if (cat.includes('project') || cat.includes('property') || !cat) {
      await PropertyModel.deleteMany(query);

      if (!isPropertyUnit) {
        // Permanently remove matching projects from DeveloperModel documents ONLY if it's a full project delete
        await DeveloperModel.updateMany({}, {
          $pull: {
            projects: {
              $or: [
                ...ids.map(id => ({ id })),
                ...ids.map(id => ({ property_code: id })),
                ...ids.map(id => ({ code: id })),
                ...ids.map(id => ({ project_id: id })),
                ...(titleRegex ? [{ title: titleRegex }] : [])
              ]
            }
          }
        });
      }

      if (Array.isArray((dbStore.data as any).properties)) {
        (dbStore.data as any).properties = (dbStore.data as any).properties.filter((p: any) => {
          const pIds = extractItemIdentifiers(p).ids;
          const matchId = pIds.some(id => ids.includes(id));
          if (isPropertyUnit) {
            return !matchId;
          }
          const pTitle = extractItemIdentifiers(p).cleanTitle.toLowerCase();
          const matchTitle = cleanTitle && pTitle && (pTitle.includes(cleanTitle.toLowerCase()) || cleanTitle.toLowerCase().includes(pTitle));
          return !matchId && !matchTitle;
        });
      }

      if (!isPropertyUnit && Array.isArray((dbStore.data as any).developers)) {
        (dbStore.data as any).developers = (dbStore.data as any).developers.map((d: any) => ({
          ...d,
          projects: Array.isArray(d.projects)
            ? d.projects.filter((proj: any) => {
                const projIds = extractItemIdentifiers(proj).ids;
                const projTitle = extractItemIdentifiers(proj).cleanTitle.toLowerCase();
                const matchId = projIds.some(id => ids.includes(id));
                const matchTitle = cleanTitle && projTitle && (projTitle.includes(cleanTitle.toLowerCase()) || cleanTitle.toLowerCase().includes(projTitle));
                return !matchId && !matchTitle;
              })
            : []
        }));
      }
    }

    if (cat.includes('dev') || (item.originalLocation && item.originalLocation.includes('Developer')) || ids.some(id => String(id).includes('DEV-'))) {
      await DeveloperModel.deleteMany(query);
      if (Array.isArray((dbStore.data as any).developers)) {
        (dbStore.data as any).developers = (dbStore.data as any).developers.filter((d: any) => {
          const dIds = extractItemIdentifiers(d).ids;
          const matchId = dIds.some(id => ids.includes(id));
          const matchName = cleanTitle && d.name && d.name.toLowerCase().trim() === cleanTitle.toLowerCase().trim();
          return !matchId && !matchName;
        });
      }
    }

    if (cat.includes('lead')) {
      await LeadModel.deleteMany(query);
      if (Array.isArray(dbStore.data.leads)) {
        dbStore.data.leads = dbStore.data.leads.filter((l: any) => !extractItemIdentifiers(l).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('match')) {
      await MatchingRequestModel.deleteMany(query);
      if (Array.isArray((dbStore.data as any).matching_requests)) {
        (dbStore.data as any).matching_requests = (dbStore.data as any).matching_requests.filter((m: any) => !extractItemIdentifiers(m).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('customer')) {
      await CustomerModel.deleteMany(query);
      await MatchingRequestModel.deleteMany(query);
      if (Array.isArray(dbStore.data.customers)) {
        dbStore.data.customers = dbStore.data.customers.filter((c: any) => !extractItemIdentifiers(c).ids.some(id => ids.includes(id)));
      }
      if (Array.isArray((dbStore.data as any).matching_requests)) {
        (dbStore.data as any).matching_requests = (dbStore.data as any).matching_requests.filter((m: any) => !extractItemIdentifiers(m).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('agreement')) {
      await AgreementModel.deleteMany(query);
      await ProjectVisitAgreementModel.deleteMany(query);
      if (Array.isArray(dbStore.data.agreements)) {
        dbStore.data.agreements = dbStore.data.agreements.filter((a: any) => !extractItemIdentifiers(a).ids.some(id => ids.includes(id)));
      }
      if (Array.isArray((dbStore.data as any).pva_agreements)) {
        (dbStore.data as any).pva_agreements = (dbStore.data as any).pva_agreements.filter((a: any) => !extractItemIdentifiers(a).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('cost sheet') || cat.includes('costsheet')) {
      await CostSheetModel.deleteMany(query);
      if (Array.isArray((dbStore.data as any).cost_sheets)) {
        (dbStore.data as any).cost_sheets = (dbStore.data as any).cost_sheets.filter((cs: any) => !extractItemIdentifiers(cs).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('billing') || cat.includes('invoice')) {
      await InvoiceModel.deleteMany(query);
      if (Array.isArray(dbStore.data.invoices)) {
        dbStore.data.invoices = dbStore.data.invoices.filter((inv: any) => !extractItemIdentifiers(inv).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('visit')) {
      await SiteVisitModel.deleteMany(query);
      if (Array.isArray(dbStore.data.site_visits)) {
        dbStore.data.site_visits = dbStore.data.site_visits.filter((v: any) => !extractItemIdentifiers(v).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('sourcing') || (item.originalLocation && item.originalLocation.includes('Sourcing'))) {
      await SourcingRequestModel.deleteMany(query);
      if (Array.isArray((dbStore.data as any).sourcing_requests)) {
        (dbStore.data as any).sourcing_requests = (dbStore.data as any).sourcing_requests.filter((s: any) => !extractItemIdentifiers(s).ids.some(id => ids.includes(id)));
      }
    }

    if (cat.includes('feedback')) {
      await VisitFeedbackModel.deleteMany(query);
      if (Array.isArray((dbStore.data as any).visit_feedbacks)) {
        (dbStore.data as any).visit_feedbacks = (dbStore.data as any).visit_feedbacks.filter((fb: any) => !extractItemIdentifiers(fb).ids.some(id => ids.includes(id)));
      }
    }

    saveData();
  } catch (err: any) {
    console.error(`Error purging item from MongoDB Atlas:`, err.message);
  }
}

export async function purgeRecycledItem(req: AuthRequest, res: Response) {
  const { item } = req.body;
  if (!item) {
    return res.status(400).json({ status: 'ERROR', message: 'Item payload is required for purging.' });
  }

  await loadData();
  await purgeSingleItemFromDB(item);
  await syncToMongoDB(dbStore.data);

  return res.json({
    status: 'SUCCESS',
    message: 'Item permanently purged from MongoDB Atlas & CRM Database'
  });
}

export async function purgeAllRecycledItems(req: AuthRequest, res: Response) {
  const { items } = req.body;
  await loadData();
  try {
    await RecycleBinModel.deleteMany({});
    (dbStore.data as any).recycled_items = [];
  } catch (e) {}

  if (Array.isArray(items) && items.length > 0) {
    for (const item of items) {
      await purgeSingleItemFromDB(item);
    }
  }

  await syncToMongoDB(dbStore.data);

  return res.json({
    status: 'SUCCESS',
    message: 'All recycled items permanently purged from MongoDB Atlas & CRM Database'
  });
}

export async function getNextSequenceCode(req: AuthRequest, res: Response) {
  try {
    const rawType = String(req.body?.type || req.query?.type || '').trim() as SequenceType;
    const count = Math.max(1, Math.min(500, Number(req.body?.count || req.query?.count || 1) || 1));

    if (!VALID_SEQUENCE_TYPES.includes(rawType)) {
      return res.status(400).json({
        status: 'ERROR',
        message: `Invalid sequence type "${rawType}". Expected one of: ${VALID_SEQUENCE_TYPES.join(', ')}`
      });
    }

    const result = await reserveNextSequenceCodes(rawType, count, dbStore.data);

    return res.json({
      status: 'SUCCESS',
      type: rawType,
      seq: result.seq,
      startSeq: result.startSeq,
      code: result.codes[0],
      codes: result.codes
    });
  } catch (err: any) {
    console.error('getNextSequenceCode Error:', err);
    return res.status(500).json({
      status: 'ERROR',
      message: err?.message || 'Failed to reserve sequence code'
    });
  }
}

export async function cachePropertyLocations(req: AuthRequest, res: Response) {
  try {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const updatedCount = upsertCoordCacheEntries(entries);
    if (updatedCount > 0 && Array.isArray(dbStore.data.properties)) {
      const entryMap = new Map<string, { locality: string; full_address: string }>();
      for (const e of entries) {
        if (e?.key && e?.full_address) {
          entryMap.set(String(e.key).trim(), {
            locality: String(e.locality || '').trim(),
            full_address: String(e.full_address).trim()
          });
        }
      }
      let touched = false;
      for (const p of dbStore.data.properties as any[]) {
        const lat = parseCoordNumber(p?.latitude ?? p?.lat ?? p?.gps_lat);
        const lng = parseCoordNumber(p?.longitude ?? p?.lng ?? p?.lon ?? p?.gps_lng);
        if (lat !== null && lng !== null) {
          const hit = entryMap.get(getCoordKey(lat, lng));
          if (hit) {
            if (hit.locality) p.locality = hit.locality;
            p.full_address = hit.full_address;
            p.address = hit.full_address;
            touched = true;
          }
        }
      }
      if (touched) {
        saveData();
      }
    }
    return res.json({ status: 'SUCCESS', updatedCount });
  } catch (err: any) {
    return res.status(500).json({ status: 'ERROR', message: err?.message || 'Failed to cache locations' });
  }
}

// ============================================================================
// PHASE 4: FAST SINGLE-RECORD REST ENDPOINTS (bypass full-array /crm/sync)
// ============================================================================
async function upsertSingleCrmRecord(
  req: AuthRequest,
  res: Response,
  opts: {
    model: mongoose.Model<any>;
    storeKey: string;
    primaryField: string;
    fallbackField?: string;
    paramName: string;
    label: string;
  }
) {
  try {
    const rawKey = decodeURIComponent(String(req.params[opts.paramName] || '')).trim();
    const body = req.body && typeof req.body === 'object' ? { ...req.body } : {};
    if (!rawKey) {
      return res.status(400).json({ status: 'ERROR', message: `${opts.label} identifier is required.` });
    }
    delete body._id;
    delete body.__v;
    const nowIso = new Date().toISOString();
    body.updated_at = body.updated_at || nowIso;
    if (!body[opts.primaryField]) body[opts.primaryField] = rawKey;
    if (opts.fallbackField && !body[opts.fallbackField]) body[opts.fallbackField] = rawKey;

    const filter = opts.fallbackField
      ? { $or: [{ [opts.primaryField]: rawKey }, { [opts.fallbackField]: rawKey }] }
      : { [opts.primaryField]: rawKey };

    let saved: any = body;
    if (mongoose.connection.readyState === 1) {
      saved = await opts.model.findOneAndUpdate(
        filter,
        { $set: body },
        { upsert: true, returnDocument: 'after', lean: true }
      );
    }

    const currentList = Array.isArray((dbStore.data as any)[opts.storeKey])
      ? [...(dbStore.data as any)[opts.storeKey]]
      : [];
    const keyLower = rawKey.toLowerCase();
    const idx = currentList.findIndex((item: any) =>
      String(item?.[opts.primaryField] || '').toLowerCase() === keyLower ||
      (opts.fallbackField && String(item?.[opts.fallbackField] || '').toLowerCase() === keyLower)
    );
    if (idx >= 0) {
      currentList[idx] = { ...currentList[idx], ...saved };
    } else {
      currentList.unshift(saved);
    }
    (dbStore.data as any)[opts.storeKey] = currentList;
    markCrmSyncCacheFresh();
    setImmediate(() => { try { dbStore.save(); } catch {} });

    return res.json({ status: 'SUCCESS', message: `${opts.label} saved.`, data: saved });
  } catch (err: any) {
    return res.status(500).json({ status: 'ERROR', message: err?.message || `Failed to save ${opts.label}` });
  }
}

export async function upsertSingleInvoice(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: InvoiceModel, storeKey: 'invoices', primaryField: 'invoice_number', fallbackField: 'id', paramName: 'invoiceNumber', label: 'Invoice'
  });
}

export async function deleteSingleInvoice(req: AuthRequest, res: Response) {
  try {
    const rawKey = decodeURIComponent(String(req.params.invoiceNumber || '')).trim();
    if (!rawKey) return res.status(400).json({ status: 'ERROR', message: 'Invoice number is required.' });
    if (mongoose.connection.readyState === 1) {
      await InvoiceModel.deleteOne({ $or: [{ invoice_number: rawKey }, { id: rawKey }] });
    }
    if (Array.isArray(dbStore.data.invoices)) {
      const k = rawKey.toLowerCase();
      dbStore.data.invoices = dbStore.data.invoices.filter((i: any) =>
        String(i?.invoice_number || '').toLowerCase() !== k && String(i?.id || '').toLowerCase() !== k
      );
    }
    markCrmSyncCacheFresh();
    setImmediate(() => { try { dbStore.save(); } catch {} });
    return res.json({ status: 'SUCCESS', message: 'Invoice deleted.' });
  } catch (err: any) {
    return res.status(500).json({ status: 'ERROR', message: err?.message || 'Failed to delete invoice' });
  }
}

export async function upsertSingleCostSheet(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: CostSheetModel, storeKey: 'cost_sheets', primaryField: 'costSheetId', fallbackField: 'id', paramName: 'costSheetId', label: 'Cost Sheet'
  });
}

export async function upsertSingleSiteVisit(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: SiteVisitModel, storeKey: 'site_visits', primaryField: 'visitId', fallbackField: 'id', paramName: 'id', label: 'Site Visit'
  });
}

export async function upsertSingleFollowup(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: FollowupModel, storeKey: 'followups', primaryField: 'id', paramName: 'id', label: 'Follow-up'
  });
}

export async function upsertSingleMatchingRequest(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: MatchingRequestModel, storeKey: 'matching_requests', primaryField: 'requestId', fallbackField: 'id', paramName: 'id', label: 'Matching Request'
  });
}

export async function upsertSingleLead(req: AuthRequest, res: Response) {
  return upsertSingleCrmRecord(req, res, {
    model: LeadModel, storeKey: 'leads', primaryField: 'lead_number', fallbackField: 'id', paramName: 'id', label: 'Lead'
  });
}

export async function atomicSourcingHandoff(req: AuthRequest, res: Response) {
  try {
    const sourcingRequest = req.body?.sourcingRequest;
    const removeMatching = req.body?.removeMatching || {};
    if (!sourcingRequest || typeof sourcingRequest !== 'object') {
      return res.status(400).json({ status: 'ERROR', message: 'sourcingRequest payload is required.' });
    }

    lastCrmWriteAt = Date.now();
    const cleanSrc: any = { ...sourcingRequest };
    delete cleanSrc._id;
    delete cleanSrc.__v;
    const srcId = String(cleanSrc.id || cleanSrc.sourcing_id || `SRM-SRC-2026-${Date.now()}`).trim();
    cleanSrc.id = srcId;
    cleanSrc.sourcing_id = cleanSrc.sourcing_id || srcId;
    cleanSrc.updated_at = new Date().toISOString();

    const targetReqId = String(removeMatching.requestId || cleanSrc.matching_id || '').trim().toLowerCase();
    const targetCustNo = String(removeMatching.customerNumber || cleanSrc.customer_number || cleanSrc.customer_id || '').trim().toLowerCase();
    const targetMob = String(removeMatching.mobile || cleanSrc.mobile || '').replace(/\D/g, '').slice(-10);

    let savedSrc: any = cleanSrc;
    if (mongoose.connection.readyState === 1) {
      savedSrc = await SourcingRequestModel.findOneAndUpdate(
        { $or: [{ id: srcId }, { sourcing_id: srcId }] },
        { $set: cleanSrc },
        { upsert: true, new: true, lean: true }
      );

      const delOr: any[] = [];
      if (targetReqId) {
        delOr.push({ requestId: new RegExp(`^${targetReqId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
        delOr.push({ id: new RegExp(`^${targetReqId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      }
      if (targetCustNo) {
        delOr.push({ customerNumber: new RegExp(`^${targetCustNo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      }
      if (delOr.length > 0) {
        await MatchingRequestModel.deleteMany({ $or: delOr }).catch(() => {});
      }
    }

    // Update in-memory store synchronously
    const currentSrcList = Array.isArray((dbStore.data as any).sourcing_requests)
      ? [...(dbStore.data as any).sourcing_requests]
      : [];
    const srcIdx = currentSrcList.findIndex((r: any) => {
      const rId = String(r?.id || r?.sourcing_id || '').trim().toLowerCase();
      const rCust = String(r?.customer_number || r?.customer_id || '').trim().toLowerCase();
      const rMob = String(r?.mobile || '').replace(/\D/g, '').slice(-10);
      return (
        rId === srcId.toLowerCase() ||
        (targetCustNo && rCust === targetCustNo) ||
        (targetMob.length >= 7 && rMob === targetMob)
      );
    });
    if (srcIdx >= 0) {
      currentSrcList[srcIdx] = { ...currentSrcList[srcIdx], ...savedSrc };
    } else {
      currentSrcList.unshift(savedSrc);
    }
    (dbStore.data as any).sourcing_requests = currentSrcList;

    if (Array.isArray((dbStore.data as any).matching_requests)) {
      (dbStore.data as any).matching_requests = (dbStore.data as any).matching_requests.filter((m: any) => {
        const mId = String(m?.requestId || m?.id || '').trim().toLowerCase();
        const mCust = String(m?.customerNumber || m?.customerId || '').trim().toLowerCase();
        const mMob = String(m?.mobile || '').replace(/\D/g, '').slice(-10);
        if (targetReqId && mId === targetReqId) return false;
        if (targetCustNo && mCust === targetCustNo) return false;
        if (targetMob.length >= 7 && mMob === targetMob) return false;
        return true;
      });
    }

    markCrmSyncCacheFresh();
    setImmediate(() => { try { dbStore.save(); } catch {} });

    return res.json({ status: 'SUCCESS', message: 'Customer moved to Property Sourcing atomically.', data: savedSrc });
  } catch (err: any) {
    return res.status(500).json({ status: 'ERROR', message: err?.message || 'Failed sourcing handoff' });
  }
}

export async function deleteSingleSourcingRequest(req: AuthRequest, res: Response) {
  try {
    const rawKey = decodeURIComponent(String(req.params.id || '')).trim();
    if (!rawKey) return res.status(400).json({ status: 'ERROR', message: 'Sourcing request ID is required.' });

    lastCrmWriteAt = Date.now();
    if (mongoose.connection.readyState === 1) {
      await SourcingRequestModel.deleteMany({ $or: [{ id: rawKey }, { sourcing_id: rawKey }] });
    }
    if (Array.isArray((dbStore.data as any).sourcing_requests)) {
      const k = rawKey.toLowerCase();
      (dbStore.data as any).sourcing_requests = (dbStore.data as any).sourcing_requests.filter((r: any) =>
        String(r?.id || '').toLowerCase() !== k && String(r?.sourcing_id || '').toLowerCase() !== k
      );
    }

    markCrmSyncCacheFresh();
    setImmediate(() => { try { dbStore.save(); } catch {} });
    return res.json({ status: 'SUCCESS', message: 'Sourcing request removed.' });
  } catch (err: any) {
    return res.status(500).json({ status: 'ERROR', message: err?.message || 'Failed to delete sourcing request' });
  }
}

