import React, { useState, useMemo, useDeferredValue, useTransition, useEffect } from 'react';
import {
  Trash2, RotateCcw, Search, AlertTriangle, CheckCircle2,
  Users, UserCheck, Building2, FileText, DollarSign, CreditCard, Navigation
} from 'lucide-react';

export const extractAllIdentifiers = (item: any): Set<string> => {
  const ids = new Set<string>();
  if (!item) return ids;

  const data = item.originalData || item;

  const isPropertyUnit = Boolean(
    data.property_code ||
    item.property_code ||
    (typeof item.id === 'string' && item.id.startsWith('SRM-PROP-')) ||
    (typeof data.code === 'string' && data.code.startsWith('SRM-PROP-')) ||
    item.originalLocation === 'Property Master / Live Inventory'
  );

  const cat = (item.category || data.category || '').toString();

  [item.id, data.id, data._id].forEach(val => {
    if (val && typeof val === 'string' && val.trim()) {
      const trimmed = val.trim();
      ids.add(trimmed);
      ids.add(trimmed.toLowerCase());
      ids.add(trimmed.toUpperCase());
    }
  });

  const isDeveloperItem = Boolean(
    cat === 'Developer' ||
    (typeof item.id === 'string' && item.id.startsWith('SRM-DEV-')) ||
    (typeof data.id === 'string' && data.id.startsWith('SRM-DEV-')) ||
    (data.name && Array.isArray(data.projects))
  );

  if (isDeveloperItem) {
    [item.id, data.id, data.name, item.name].forEach(val => {
      if (val && typeof val === 'string' && val.trim()) {
        const trimmed = val.trim();
        ids.add(trimmed);
        ids.add(trimmed.toLowerCase());
        ids.add(trimmed.toUpperCase());
      }
    });
    return ids;
  }

  const isVisitItem = (
    cat === 'Visit Management' ||
    Boolean(data.visitId || item.visitId || data.visitPlanId || item.visitPlanId || data.visitScheduleId || item.visitScheduleId || data.site_visit_code)
  );

  if (isVisitItem) {
    [
      data.visitId,
      data.visitScheduleId,
      data.visitPlanId,
      data.site_visit_code,
      item.visitId,
      item.visitScheduleId,
      item.visitPlanId
    ].forEach(val => {
      if (val && typeof val === 'string' && val.trim()) {
        const trimmed = val.trim();
        ids.add(trimmed);
        ids.add(trimmed.toLowerCase());
        ids.add(trimmed.toUpperCase());
      }
    });

    const titleAndDetails = `${item.title || ''} ${item.details || ''} ${data.title || ''} ${data.details || ''}`;
    const vsMatches = titleAndDetails.match(/SRM-VS-(?:20\d{2}-)?\d+/gi);
    if (vsMatches) {
      vsMatches.forEach(m => {
        const trimmed = m.trim();
        ids.add(trimmed);
        ids.add(trimmed.toLowerCase());
      });
    }

    return ids;
  }

  if (cat === 'Cost Sheet') {
    [data.costSheetId, data.cost_sheet_id, item.costSheetId].forEach(val => {
      if (val && typeof val === 'string' && val.trim()) {
        const trimmed = val.trim();
        ids.add(trimmed);
        ids.add(trimmed.toLowerCase());
        ids.add(trimmed.toUpperCase());
      }
    });
    return ids;
  }

  [
    item.customer_number,
    item.lead_number,
    data.property_code,
    data.code,
    data.lead_number,
    data.leadNumber,
    data.customer_number,
    data.customerNumber,
    data.customerId,
    data.requestId,
    data.matchingId,
    data.name,
    data.full_name,
    data.customer_name,
    data.mobile,
    data.phone
  ].forEach(val => {
    if (val && typeof val === 'string' && val.trim()) {
      const trimmed = val.trim();
      ids.add(trimmed);
      ids.add(trimmed.toLowerCase());
      ids.add(trimmed.toUpperCase());
    }
  });

  if (!isPropertyUnit) {
    if (data.project_id && typeof data.project_id === 'string') {
      ids.add(data.project_id.trim());
      ids.add(data.project_id.trim().toLowerCase());
    }
    if (data.project_code && typeof data.project_code === 'string') {
      ids.add(data.project_code.trim());
      ids.add(data.project_code.trim().toLowerCase());
    }

    const titlesToProcess = [
      item.title,
      data.title,
      data.property_title,
      data.project_title,
      data.project_name,
      data.name,
      data.customerName,
      data.customer_name
    ];

    titlesToProcess.forEach(rawTitle => {
      if (rawTitle && typeof rawTitle === 'string' && rawTitle.trim()) {
        const t = rawTitle.trim();
        ids.add(t.toLowerCase());
        const cleanT = t.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        if (cleanT) ids.add(cleanT);
        const match = t.match(/\(([^)]+)\)/);
        if (match && match[1]) {
          ids.add(match[1].trim().toLowerCase());
          ids.add(match[1].trim().toUpperCase());
        }
      }
    });
  }

  return ids;
};

export const isItemInRecycledSet = (targetItem: any, recycledSet: Set<string>): boolean => {
  if (!targetItem || !recycledSet || recycledSet.size === 0) return false;
  const targetIds = extractAllIdentifiers(targetItem);
  for (const id of targetIds) {
    if (recycledSet.has(id)) return true;
  }
  return false;
};

export function useRecycleBin(deps: {
  getCurrentRole: () => string;
  getLeadsList: () => any[];
  setLeadsList: React.Dispatch<React.SetStateAction<any[]>>;
  getCustomers: () => any[];
  setCustomers: React.Dispatch<React.SetStateAction<any[]>>;
  getDevelopers: () => any[];
  setDevelopers: React.Dispatch<React.SetStateAction<any[]>>;
  getProperties: () => any[];
  setProperties: React.Dispatch<React.SetStateAction<any[]>>;
  getAgreements: () => any[];
  setAgreements: React.Dispatch<React.SetStateAction<any[]>>;
  getProjectVisitAgreements: () => any[];
  setProjectVisitAgreements: React.Dispatch<React.SetStateAction<any[]>>;
  getIndividualCostSheets: () => any[];
  setIndividualCostSheets: React.Dispatch<React.SetStateAction<any[]>>;
  getInvoices: () => any[];
  setInvoices: React.Dispatch<React.SetStateAction<any[]>>;
  getScheduledVisits: () => any[];
  setScheduledVisits: React.Dispatch<React.SetStateAction<any[]>>;
  getVisitPlans: () => any[];
  setVisitPlans: React.Dispatch<React.SetStateAction<any[]>>;
  getMatchingRequestsQueue: () => any[];
  setMatchingRequestsQueue: React.Dispatch<React.SetStateAction<any[]>>;
  syncAllToMongoDB: (overrideData?: any) => Promise<void> | void;
}) {
  const [recycledItems, setRecycledItems] = useState<any[]>([]);

  useEffect(() => {
    try {
      ['swaramayi_recycled_items'].forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }, []);

  const handleRecycleItem = async (itemData: {
    id?: string;
    title: string;
    category: 'Lead' | 'Customer' | 'Matching' | 'Project' | 'Developer' | 'Agreement' | 'Cost Sheet' | 'Billing' | 'Visit Management';
    originalLocation: string;
    details?: string;
    originalData: any;
  }) => {
    const currentRole = deps.getCurrentRole();
    const newItem = {
      id: itemData.id || `TRASH-${Date.now()}`,
      title: itemData.title,
      category: itemData.category,
      deletedBy: `${currentRole === 'SUPER_ADMIN' ? 'Avishek Das (SUPER_ADMIN)' : currentRole}`,
      deletedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      originalLocation: itemData.originalLocation,
      details: itemData.details || itemData.title,
      originalData: itemData.originalData
    };
    const updated = [newItem, ...recycledItems.filter(r => r.id !== newItem.id)];
    setRecycledItems(updated);

    if (itemData.category === 'Lead') {
      const orig = itemData.originalData || {};
      const delIds = Array.from(
        new Set(
          [itemData.id, orig.id, orig.lead_number]
            .filter(Boolean)
            .map(v => String(v))
        )
      );
      await deps.syncAllToMongoDB({
        recycled_items: updated,
        leads: [],
        deleted_lead_ids: delIds
      });
    } else {
      await deps.syncAllToMongoDB({ recycled_items: updated });
    }
  };

  const handleRestoreRecycledItem = async (item: any) => {
    const rawData = item.originalData || {};
    const { _id: _omitId, __v: _omitV, ...cleanData } = rawData;
    const data = Object.keys(cleanData).length > 0 ? cleanData : rawData;
    const updatedRecycled = recycledItems.filter(r => r.id !== item.id);
    setRecycledItems(updatedRecycled);

    switch (item.category) {
      case 'Lead': {
        const restoredLead = {
          ...data,
          id: data.id || item.id || `LD-RESTORED-${Date.now()}`,
          updated_at: new Date().toISOString()
        };
        const updatedLeads = [
          restoredLead,
          ...(deps.getLeadsList() || []).filter(
            l =>
              (!restoredLead.id || l.id !== restoredLead.id) &&
              (!restoredLead.lead_number || l.lead_number !== restoredLead.lead_number)
          )
        ];
        deps.setLeadsList(updatedLeads);
        await deps.syncAllToMongoDB({ leads: [restoredLead], recycled_items: updatedRecycled });
        return;
      }
      case 'Customer': {
        const updatedCusts = [data, ...(deps.getCustomers() || []).filter(c => c.id !== data.id && c.customer_number !== data.customer_number)];
        deps.setCustomers(updatedCusts);
        await deps.syncAllToMongoDB({ customers: updatedCusts, recycled_items: updatedRecycled });
        return;
      }
      case 'Developer': {
        const existingDevs = deps.getDevelopers() || [];
        const idConflict = existingDevs.find((d: any) => d.id === data.id && String(d.name || '').trim().toLowerCase() !== String(data.name || '').trim().toLowerCase());
        let restoredDev = data;
        if (idConflict) {
          const maxNum = existingDevs.reduce((mx: number, d: any) => {
            const m = String(d?.id || '').match(/SRM-DEV-(?:20\d{2}-)?(\d+)/i);
            const n = m ? parseInt(m[1], 10) : 0;
            return (n > mx && n < 100000) ? n : mx;
          }, 0);
          const freshId = `SRM-DEV-${new Date().getFullYear()}-${String(maxNum + 1).padStart(6, '0')}`;
          restoredDev = {
            ...data,
            id: freshId,
            projects: Array.isArray(data.projects) ? data.projects.map((p: any) => ({ ...p, developer_id: freshId })) : []
          };
        }
        const updatedDevs = [restoredDev, ...existingDevs.filter((d: any) => d.id !== restoredDev.id && String(d.name || '').trim().toLowerCase() !== String(restoredDev.name || '').trim().toLowerCase())];
        deps.setDevelopers(updatedDevs);
        await deps.syncAllToMongoDB({ developers: updatedDevs, recycled_items: updatedRecycled });
        return;
      }
      case 'Project':
        if (data.projects || data.projectsCount !== undefined) {
          const updatedDevs = [data, ...(deps.getDevelopers() || []).filter(d => d.id !== data.id && d.name !== data.name)];
          deps.setDevelopers(updatedDevs);
          await deps.syncAllToMongoDB({ developers: updatedDevs, recycled_items: updatedRecycled });
        } else {
          const updatedProps = [data, ...(deps.getProperties() || []).filter(p => p.id !== data.id && p.property_code !== data.property_code)];
          deps.setProperties(updatedProps);
          await deps.syncAllToMongoDB({ properties: updatedProps, recycled_items: updatedRecycled });
        }
        return;
      case 'Agreement':
        if (data.pvaData) {
          deps.setProjectVisitAgreements(prev => [data, ...prev.filter((p: any) => p.id !== data.id)]);
          await deps.syncAllToMongoDB({ recycled_items: updatedRecycled });
        } else {
          const updatedAgrs = [data, ...(deps.getAgreements() || []).filter((a: any) => a.id !== data.id)];
          deps.setAgreements(updatedAgrs);
          await deps.syncAllToMongoDB({ agreements: updatedAgrs, recycled_items: updatedRecycled });
        }
        return;
      case 'Cost Sheet': {
        const updatedCs = [data, ...(deps.getIndividualCostSheets() || []).filter((c: any) => c.id !== data.id && c.costSheetId !== data.costSheetId)];
        deps.setIndividualCostSheets(updatedCs);
        await deps.syncAllToMongoDB({ cost_sheets: updatedCs, recycled_items: updatedRecycled });
        return;
      }
      case 'Billing': {
        const updatedInvs = [data, ...(deps.getInvoices() || []).filter((i: any) => i.id !== data.id && i.invoice_number !== data.invoice_number)];
        deps.setInvoices(updatedInvs);
        await deps.syncAllToMongoDB({ invoices: updatedInvs, recycled_items: updatedRecycled });
        return;
      }
      case 'Visit Management': {
        const visitIdToRestore = data.visitId || data.visitScheduleId || data.visitPlanId || item.id || (item.title && (item.title.match(/SRM-VS-2026-\d+/i) || [])[0]);
        const costSheetIdToRestore = data.costSheetId || item.costSheetId;

        const remainingRecycled = recycledItems.filter(r => {
          if (r.id === item.id) return false;
          if (visitIdToRestore) {
            if (r.id === visitIdToRestore) return false;
            const rData = r.originalData || {};
            if (rData.visitId === visitIdToRestore || rData.visitScheduleId === visitIdToRestore || rData.id === visitIdToRestore) return false;
            if (r.title && r.title.includes(visitIdToRestore)) return false;
          }
          return true;
        });

        const restoredVisit = {
          ...data,
          id: visitIdToRestore || data.id || `VS-${Date.now()}`,
          visitId: visitIdToRestore || `SRM-VS-2026-${String(Date.now()).slice(-6)}`,
          visitScheduleId: data.visitScheduleId || visitIdToRestore,
          visitPlanId: data.visitPlanId || visitIdToRestore,
          costSheetId: costSheetIdToRestore || data.costSheetId,
          status: (data.status === 'DELETED' || data.status === 'CANCELLED') ? 'ASSIGNED' : (data.status || 'ASSIGNED')
        };

        const updatedVisits = [restoredVisit, ...(deps.getScheduledVisits() || []).filter((s: any) =>
          s.visitId !== restoredVisit.visitId &&
          s.visitScheduleId !== restoredVisit.visitId &&
          s.id !== restoredVisit.id &&
          (!restoredVisit.costSheetId || s.costSheetId !== restoredVisit.costSheetId)
        )];
        deps.setScheduledVisits(updatedVisits);

        const updatedPlans = [restoredVisit, ...(deps.getVisitPlans() || []).filter((p: any) =>
          p.visitPlanId !== restoredVisit.visitId &&
          p.visitScheduleId !== restoredVisit.visitId &&
          p.id !== restoredVisit.id
        )];
        deps.setVisitPlans(updatedPlans);

        setRecycledItems(remainingRecycled);

        deps.syncAllToMongoDB({
          site_visits: updatedVisits,
          recycled_items: remainingRecycled
        });
        return;
      }
      case 'Matching': {
        const restoredReqId = data.requestId || data.id || item.id;
        const restoredMatch = {
          ...data,
          id: data.id || restoredReqId,
          requestId: restoredReqId,
          status: data.status || 'PENDING'
        };
        const updatedMatches = [
          restoredMatch,
          ...(deps.getMatchingRequestsQueue() || []).filter((m: any) =>
            m.requestId !== restoredMatch.requestId && m.id !== restoredMatch.id
          )
        ];
        deps.setMatchingRequestsQueue(updatedMatches);

        // Also ensure customer exists in customers if it was removed alongside matching delete
        const custNum = data.customerNumber || data.customerId;
        const custName = data.customerName || data.name;
        const mob = data.mobile || '';
        const existingCust = (deps.getCustomers() || []).some((c: any) =>
          (custNum && (c.customer_number === custNum || c.customerNumber === custNum || c.id === custNum)) ||
          (mob && (c.mobile === mob || c.phone === mob))
        );
        let nextCusts = deps.getCustomers() || [];
        if (!existingCust && (custNum || custName)) {
          const restoredCust = {
            id: custNum || `CUS-${Date.now()}`,
            customer_number: custNum,
            name: custName || 'Customer',
            mobile: mob,
            email: data.email || '',
            preferred_location: data.preferredArea || '',
            configuration: data.configuration || '2BHK',
            budget: data.budget || '',
            budget_min: data.budget_min,
            budget_max: data.budget_max,
            property_type: data.propertyType || 'Flat / Apartment',
            created_at: data.created_at || new Date().toISOString()
          };
          nextCusts = [restoredCust, ...nextCusts];
          deps.setCustomers(nextCusts);
        }

        await deps.syncAllToMongoDB({
          matching_requests: updatedMatches,
          customers: nextCusts,
          recycled_items: updatedRecycled
        });
        return;
      }
      default:
        if (data.full_name || data.customer_name || data.customerName) {
          const updated = [data, ...(deps.getCustomers() || [])];
          deps.setCustomers(updated);
          await deps.syncAllToMongoDB({ customers: updated, recycled_items: updatedRecycled });
        } else if (data.property_code || data.title) {
          const updated = [data, ...(deps.getProperties() || [])];
          deps.setProperties(updated);
          await deps.syncAllToMongoDB({ properties: updated, recycled_items: updatedRecycled });
        } else {
          await deps.syncAllToMongoDB({ recycled_items: updatedRecycled });
        }
        return;
    }
  };

  const handlePurgeRecycledItem = (item: any) => {
    const updatedRecycled = recycledItems.filter(r => r.id !== item.id);
    setRecycledItems(updatedRecycled);

    const purgeSet = extractAllIdentifiers(item);
    const cat = (item.category || '').toLowerCase();

    let nextProps = deps.getProperties();
    if (cat.includes('prop') || cat.includes('unit') || cat.includes('project')) {
      nextProps = nextProps.filter(p => !isItemInRecycledSet(p, purgeSet));
      deps.setProperties(nextProps);
    }

    let nextDevs = deps.getDevelopers();
    if (cat.includes('dev') || cat.includes('project') || (item.originalLocation && item.originalLocation.includes('Developer')) || (typeof item.id === 'string' && item.id.includes('DEV-'))) {
      const devName = (item.originalData?.name || item.name || item.title || '').replace(/^Developer\s*-\s*/i, '').replace(/\s*\([^)]*\)$/, '').trim().toLowerCase();
      nextDevs = (nextDevs || [])
        .filter((d: any) => {
          if (isItemInRecycledSet(d, purgeSet)) return false;
          if (d.id === item.id || (item.originalData && d.id === item.originalData.id)) return false;
          if (devName && d.name && d.name.toLowerCase().trim() === devName) return false;
          return true;
        })
        .map((d: any) => ({
          ...d,
          projects: (d.projects || []).filter((proj: any) => !isItemInRecycledSet(proj, purgeSet))
        }));
      deps.setDevelopers(nextDevs);
    }

    let nextCusts = deps.getCustomers();
    if (cat.includes('cust')) {
      nextCusts = (nextCusts || []).filter(c => !isItemInRecycledSet(c, purgeSet));
      deps.setCustomers(nextCusts);
    }

    let nextLeads = deps.getLeadsList();
    if (cat.includes('lead')) {
      const orig = item.originalData || {};
      const targetLeadId = (item.id || '').toString().toLowerCase().trim();
      const targetLeadNum = (orig.lead_number || item.lead_number || '').toString().toLowerCase().trim();
      const targetMob = (orig.mobile || orig.phone || item.mobile || item.phone || '').replace(/\D/g, '');
      const targetName = (orig.customer_name || orig.name || item.customer_name || item.name || '').toLowerCase().trim();

      nextLeads = (nextLeads || []).filter(l => {
        if (!l) return false;
        if (isItemInRecycledSet(l, purgeSet)) return false;
        const lId = (l.id || '').toString().toLowerCase().trim();
        const lNum = (l.lead_number || l.customer_number || '').toString().toLowerCase().trim();
        const lMob = (l.mobile || l.phone || '').replace(/\D/g, '');
        const lName = (l.customer_name || l.name || '').toLowerCase().trim();

        if (targetLeadId && (lId === targetLeadId || lNum === targetLeadId)) return false;
        if (targetLeadNum && (lNum === targetLeadNum || lId === targetLeadNum)) return false;
        if (targetMob && targetMob.length >= 7 && lMob && (lMob.endsWith(targetMob) || targetMob.endsWith(lMob))) return false;
        if (targetName && targetName.length > 2 && lName === targetName) return false;
        return true;
      });
      deps.setLeadsList(nextLeads);
    }

    let nextMatches = deps.getMatchingRequestsQueue();
    if (cat.includes('match') || cat.includes('cust')) {
      nextMatches = (nextMatches || []).filter(m => !isItemInRecycledSet(m, purgeSet));
      deps.setMatchingRequestsQueue(nextMatches);
    }

    let nextCostSheets = deps.getIndividualCostSheets();
    if (cat.includes('cost')) {
      nextCostSheets = (nextCostSheets || []).filter((cs: any) => !isItemInRecycledSet(cs, purgeSet));
      deps.setIndividualCostSheets(nextCostSheets);
    }

    let nextVisits = deps.getScheduledVisits();
    if (cat.includes('visit')) {
      nextVisits = (nextVisits || []).filter((v: any) => !isItemInRecycledSet(v, purgeSet));
      deps.setScheduledVisits(nextVisits);
    }

    const purgeUrl = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? 'http://localhost:5000/api/v1/crm/purge'
      : '/api/v1/crm/purge';

    fetch(purgeUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item })
    }).catch(err => console.warn('Direct MongoDB Purge API Error:', err));

    setTimeout(() => {
      deps.syncAllToMongoDB({
        recycled_items: updatedRecycled,
        properties: nextProps,
        developers: nextDevs,
        customers: nextCusts,
        leads: nextLeads,
        matching_requests: nextMatches,
        cost_sheets: nextCostSheets,
        site_visits: nextVisits
      });
    }, 100);
  };

  const handleEmptyRecycleBin = () => {
    const itemsToPurge = [...recycledItems];
    setRecycledItems([]);

    const purgedDevIds = new Set<string>();
    itemsToPurge.forEach(i => {
      const cat = (i.category || '').toLowerCase();
      if (cat.includes('dev') || (i.originalLocation || '').includes('Developer') || (typeof i.id === 'string' && i.id.includes('DEV-'))) {
        purgedDevIds.add(String(i.id).toLowerCase());
        if (i.originalData?.id) purgedDevIds.add(String(i.originalData.id).toLowerCase());
        if (i.originalData?.name) purgedDevIds.add(String(i.originalData.name).toLowerCase().trim());
      }
    });

    let nextDevs = deps.getDevelopers();
    if (purgedDevIds.size > 0) {
      nextDevs = (nextDevs || []).filter((d: any) =>
        !purgedDevIds.has(String(d.id).toLowerCase()) &&
        !purgedDevIds.has(String(d.name || '').toLowerCase().trim())
      );
      deps.setDevelopers(nextDevs);
    }

    deps.syncAllToMongoDB({ recycled_items: [], developers: nextDevs });

    const purgeAllUrl = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? 'http://localhost:5000/api/v1/crm/purge-all'
      : '/api/v1/crm/purge-all';

    fetch(purgeAllUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemsToPurge })
    }).catch(err => console.warn('Direct MongoDB Purge All API Error:', err));

    setTimeout(() => {
      deps.syncAllToMongoDB();
    }, 100);
  };

  const handleBulkRestoreRecycledItems = async (itemsToRestore: any[]) => {
    if (!Array.isArray(itemsToRestore) || itemsToRestore.length === 0) return;

    const restoreIdsSet = new Set(itemsToRestore.map((i: any) => i.id));
    const nextRecycled = recycledItems.filter(r => !restoreIdsSet.has(r.id));
    setRecycledItems(nextRecycled);

    const devsToRestore: any[] = [];
    const propsToRestore: any[] = [];
    const custsToRestore: any[] = [];
    const matchesToRestore: any[] = [];
    const leadsToRestore: any[] = [];
    const agrsToRestore: any[] = [];
    const pvasToRestore: any[] = [];
    const csToRestore: any[] = [];
    const invsToRestore: any[] = [];
    const visitsToRestore: any[] = [];

    itemsToRestore.forEach(item => {
      const rawData = item.originalData || {};
      const { _id: _omitId, __v: _omitV, ...cleanData } = rawData;
      const data = Object.keys(cleanData).length > 0 ? cleanData : rawData;
      switch (item.category) {
        case 'Developer':
          devsToRestore.push(data);
          break;
        case 'Project':
          if (data.projects || data.projectsCount !== undefined) {
            devsToRestore.push(data);
          } else {
            propsToRestore.push(data);
          }
          break;
        case 'Lead':
          leadsToRestore.push({
            ...data,
            id: data.id || item.id || `LD-RESTORED-${Date.now()}`,
            updated_at: new Date().toISOString()
          });
          break;
        case 'Customer':
          custsToRestore.push(data);
          break;
        case 'Matching':
          matchesToRestore.push({
            ...data,
            id: data.id || data.requestId || item.id,
            requestId: data.requestId || data.id || item.id,
            status: data.status || 'PENDING'
          });
          break;
        case 'Agreement':
          if (data.pvaData) {
            pvasToRestore.push(data);
          } else {
            agrsToRestore.push(data);
          }
          break;
        case 'Cost Sheet':
          csToRestore.push(data);
          break;
        case 'Billing':
          invsToRestore.push(data);
          break;
        case 'Visit Management':
          visitsToRestore.push({ ...data, item });
          break;
        default:
          if (data.full_name || data.customer_name) {
            custsToRestore.push(data);
          } else if (data.property_code || data.title) {
            propsToRestore.push(data);
          }
          break;
      }
    });

    const mongoPayload: any = { recycled_items: nextRecycled };

    if (devsToRestore.length > 0) {
      const restoreDevMap = new Map();
      devsToRestore.forEach(d => {
        if (d.id) restoreDevMap.set(d.id, d);
        if (d.name) restoreDevMap.set(d.name.toLowerCase().trim(), d);
      });
      const remaining = (deps.getDevelopers() || []).filter(d => !restoreDevMap.has(d.id) && !(d.name && restoreDevMap.has(d.name.toLowerCase().trim())));
      const updatedDevs = [...devsToRestore, ...remaining];
      deps.setDevelopers(updatedDevs);
      mongoPayload.developers = updatedDevs;
    }

    if (propsToRestore.length > 0) {
      const restorePropIds = new Set(propsToRestore.map(p => p.id || p.property_code));
      const updatedProps = [...propsToRestore, ...(deps.getProperties() || []).filter(p => !restorePropIds.has(p.id) && !restorePropIds.has(p.property_code))];
      deps.setProperties(updatedProps);
      mongoPayload.properties = updatedProps;
    }

    if (custsToRestore.length > 0) {
      const restoreCustIds = new Set(custsToRestore.map(c => c.id || c.customer_number));
      const updatedCusts = [...custsToRestore, ...(deps.getCustomers() || []).filter(c => !restoreCustIds.has(c.id) && !restoreCustIds.has(c.customer_number))];
      deps.setCustomers(updatedCusts);
      mongoPayload.customers = updatedCusts;
    }

    if (matchesToRestore.length > 0) {
      const restoreMatchIds = new Set(matchesToRestore.map(m => m.requestId || m.id));
      const updatedMatches = [
        ...matchesToRestore,
        ...(deps.getMatchingRequestsQueue() || []).filter((m: any) => !restoreMatchIds.has(m.requestId) && !restoreMatchIds.has(m.id))
      ];
      deps.setMatchingRequestsQueue(updatedMatches);
      mongoPayload.matching_requests = updatedMatches;
    }

    if (leadsToRestore.length > 0) {
      const restoreLeadIds = new Set(leadsToRestore.map(l => l.id).filter(Boolean));
      const restoreLeadNums = new Set(leadsToRestore.map(l => l.lead_number).filter(Boolean));
      const updatedLeads = [
        ...leadsToRestore,
        ...(deps.getLeadsList() || []).filter(l => !restoreLeadIds.has(l.id) && !restoreLeadNums.has(l.lead_number))
      ];
      deps.setLeadsList(updatedLeads);
      mongoPayload.leads = leadsToRestore;
    }

    if (agrsToRestore.length > 0) {
      const restoreAgrIds = new Set(agrsToRestore.map(a => a.id));
      const updatedAgrs = [...agrsToRestore, ...(deps.getAgreements() || []).filter(a => !restoreAgrIds.has(a.id))];
      deps.setAgreements(updatedAgrs);
      mongoPayload.agreements = updatedAgrs;
    }

    if (pvasToRestore.length > 0) {
      const restorePvaIds = new Set(pvasToRestore.map(p => p.id));
      const updatedPvas = [...pvasToRestore, ...(deps.getProjectVisitAgreements() || []).filter(p => !restorePvaIds.has(p.id))];
      deps.setProjectVisitAgreements(updatedPvas);
      mongoPayload.pva_agreements = updatedPvas;
    }

    if (csToRestore.length > 0) {
      const restoreCsIds = new Set(csToRestore.map(c => c.id || c.costSheetId));
      const updatedCs = [...csToRestore, ...(deps.getIndividualCostSheets() || []).filter(c => !restoreCsIds.has(c.id) && !restoreCsIds.has(c.costSheetId))];
      deps.setIndividualCostSheets(updatedCs);
      mongoPayload.cost_sheets = updatedCs;
    }

    if (invsToRestore.length > 0) {
      const restoreInvIds = new Set(invsToRestore.map(i => i.id || i.invoice_number));
      const updatedInvs = [...invsToRestore, ...(deps.getInvoices() || []).filter(i => !restoreInvIds.has(i.id) && !restoreInvIds.has(i.invoice_number))];
      deps.setInvoices(updatedInvs);
      mongoPayload.invoices = updatedInvs;
    }

    if (visitsToRestore.length > 0) {
      const restoredVisits = visitsToRestore.map(({ item, ...data }) => {
        const visitIdToRestore = data.visitId || data.visitScheduleId || data.visitPlanId || item.id || (item.title && (item.title.match(/SRM-VS-2026-\d+/i) || [])[0]);
        return {
          ...data,
          id: visitIdToRestore || data.id || `VS-${Date.now()}`,
          visitId: visitIdToRestore || `SRM-VS-2026-${String(Date.now()).slice(-6)}`,
          visitScheduleId: data.visitScheduleId || visitIdToRestore,
          visitPlanId: data.visitPlanId || visitIdToRestore,
          status: (data.status === 'DELETED' || data.status === 'CANCELLED') ? 'ASSIGNED' : (data.status || 'ASSIGNED')
        };
      });
      const vIds = new Set(restoredVisits.map(v => v.visitId));
      const updatedVisits = [...restoredVisits, ...(deps.getScheduledVisits() || []).filter((s: any) => !vIds.has(s.visitId))];
      deps.setScheduledVisits(updatedVisits);
      mongoPayload.site_visits = updatedVisits;
    }

    await deps.syncAllToMongoDB(mongoPayload);
  };

  const handleBulkPurgeRecycledItems = (itemsToPurge: any[]) => {
    if (!Array.isArray(itemsToPurge) || itemsToPurge.length === 0) return;

    const purgeIdsSet = new Set(itemsToPurge.map((i: any) => i.id));
    const updatedRecycled = recycledItems.filter(r => !purgeIdsSet.has(r.id));
    setRecycledItems(updatedRecycled);

    const fullPurgeSet = new Set<string>();
    itemsToPurge.forEach(item => {
      extractAllIdentifiers(item).forEach(id => fullPurgeSet.add(id));
    });

    const hasProp = itemsToPurge.some(i => {
      const cat = (i.category || '').toLowerCase();
      return cat.includes('prop') || cat.includes('unit') || cat.includes('project');
    });
    if (hasProp) {
      deps.setProperties(prev => prev.filter(p => !isItemInRecycledSet(p, fullPurgeSet)));
    }

    const hasDev = itemsToPurge.some(i => {
      const cat = (i.category || '').toLowerCase();
      return cat.includes('dev') || cat.includes('project') || (i.originalLocation && i.originalLocation.includes('Developer')) || (typeof i.id === 'string' && i.id.includes('DEV-'));
    });
    if (hasDev) {
      deps.setDevelopers(prev => (prev || []).filter((d: any) => !isItemInRecycledSet(d, fullPurgeSet)));
    }

    const hasCust = itemsToPurge.some(i => (i.category || '').toLowerCase().includes('cust'));
    if (hasCust) {
      deps.setCustomers(prev => (prev || []).filter(c => !isItemInRecycledSet(c, fullPurgeSet)));
    }

    const hasLead = itemsToPurge.some(i => (i.category || '').toLowerCase().includes('lead'));
    if (hasLead) {
      deps.setLeadsList(prev => (prev || []).filter(l => !isItemInRecycledSet(l, fullPurgeSet)));
    }

    const purgeAllUrl = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? 'http://localhost:5000/api/v1/crm/purge-all'
      : '/api/v1/crm/purge-all';

    fetch(purgeAllUrl, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemsToPurge })
    }).catch(err => console.warn('Direct MongoDB Purge All API Error:', err));

    deps.syncAllToMongoDB({ recycled_items: updatedRecycled });
  };

  return {
    recycledItems,
    setRecycledItems,
    handleRecycleItem,
    handleRestoreRecycledItem,
    handleBulkRestoreRecycledItems,
    handlePurgeRecycledItem,
    handleBulkPurgeRecycledItems,
    handleEmptyRecycleBin
  };
}

export interface RecycleBinItem {
  id: string;
  title: string;
  category: 'Lead' | 'Customer' | 'Project' | 'Developer' | 'Agreement' | 'Cost Sheet' | 'Billing' | 'Visit Management';
  deletedBy: string;
  deletedAt: string;
  originalLocation: string;
  details: string;
  originalData?: any;
}

interface RecycleBinViewProps {
  isLight: boolean;
  recycledItems: RecycleBinItem[];
  windowWidth?: number;
  onRestoreItem: (item: RecycleBinItem) => void;
  onBulkRestoreItems?: (items: RecycleBinItem[]) => void;
  onPurgeItem: (item: RecycleBinItem) => void;
  onBulkPurgeItems?: (items: RecycleBinItem[]) => void;
  onEmptyBin: () => void;
}

export const RecycleBinView: React.FC<RecycleBinViewProps> = React.memo(({
  isLight,
  recycledItems = [],
  windowWidth,
  onRestoreItem,
  onBulkRestoreItems,
  onPurgeItem,
  onBulkPurgeItems,
  onEmptyBin
}) => {
  const [winWidth, setWinWidth] = useState<number>(windowWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200));

  React.useEffect(() => {
    if (windowWidth) {
      setWinWidth(windowWidth);
    } else {
      const handleResize = () => setWinWidth(window.innerWidth);
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
  }, [windowWidth]);

  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [, startTransition] = useTransition();
  const [visibleLimit, setVisibleLimit] = useState<number>(50);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [itemToPurge, setItemToPurge] = useState<RecycleBinItem | null>(null);
  const [showEmptyConfirmModal, setShowEmptyConfirmModal] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const filteredItems = useMemo(() => {
    const q = deferredSearchQuery.toLowerCase();
    return recycledItems.filter(item => {
      const matchesCat = filterCategory === 'ALL' || item.category === filterCategory;
      const matchesQuery = !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.id || '').toLowerCase().includes(q) ||
        (item.details || '').toLowerCase().includes(q) ||
        (item.deletedBy || '').toLowerCase().includes(q) ||
        (item.originalLocation || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [recycledItems, filterCategory, deferredSearchQuery]);

  const isAllSelected = filteredItems.length > 0 && filteredItems.every(i => selectedItemIds.includes(i.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(filteredItems.map(i => i.id));
    }
  };

  const handleToggleSelectItem = (id: string) => {
    setSelectedItemIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkRestore = () => {
    const itemsToRestore = recycledItems.filter(i => selectedItemIds.includes(i.id));
    if (itemsToRestore.length === 0) return;
    if (onBulkRestoreItems) {
      onBulkRestoreItems(itemsToRestore);
    } else {
      itemsToRestore.forEach(item => onRestoreItem(item));
    }
    showToast(`✅ Restored ${itemsToRestore.length} selected item(s)!`);
    setSelectedItemIds([]);
  };

  const handleBulkPurge = () => {
    const itemsToPurge = recycledItems.filter(i => selectedItemIds.includes(i.id));
    if (itemsToPurge.length === 0) return;
    if (window.confirm(`⚠️ PERMANENT DELETION CONFIRMATION:\n\nAre you sure you want to permanently purge ${itemsToPurge.length} selected item(s) from the Recycle Bin? This action CANNOT be undone.`)) {
      if (onBulkPurgeItems) {
        onBulkPurgeItems(itemsToPurge);
      } else {
        itemsToPurge.forEach(item => onPurgeItem(item));
      }
      showToast(`🗑️ Permanently purged ${itemsToPurge.length} selected item(s).`);
      setSelectedItemIds([]);
    }
  };

  const handleRestore = (item: RecycleBinItem) => {
    onRestoreItem(item);
    showToast(`✅ "${item.title}" restored to ${item.originalLocation}!`);
  };

  const handleConfirmPurge = () => {
    if (!itemToPurge) return;
    onPurgeItem(itemToPurge);
    showToast(`🗑️ "${itemToPurge.title}" permanently deleted from CRM.`);
    setItemToPurge(null);
  };

  const handleEmptyBin = () => {
    onEmptyBin();
    setShowEmptyConfirmModal(false);
    showToast(`✨ Recycle Bin has been completely emptied.`);
  };

  const getCategoryIcon = (cat: RecycleBinItem['category']) => {
    switch (cat) {
      case 'Lead': return <Users size={16} color="#38bdf8" />;
      case 'Customer': return <UserCheck size={16} color="#10b981" />;
      case 'Project': return <Building2 size={16} color="#f59e0b" />;
      case 'Developer': return <Building2 size={16} color="#a855f7" />;
      case 'Agreement': return <FileText size={16} color="#ec4899" />;
      case 'Cost Sheet': return <DollarSign size={16} color="#8b5cf6" />;
      case 'Billing': return <CreditCard size={16} color="#06b6d4" />;
      case 'Visit Management': return <Navigation size={16} color="#eab308" />;
      default: return <Trash2 size={16} color="#94a3b8" />;
    }
  };

  const bgCard = isLight ? '#ffffff' : '#0f172a';
  const borderCol = isLight ? '#e2e8f0' : '#1e293b';
  const textMain = isLight ? '#0f172a' : '#f8fafc';
  const textSub = isLight ? '#64748b' : '#94a3b8';

  return (
    <div style={{ padding: winWidth <= 640 ? '12px' : '24px', color: textMain, maxWidth: '1400px', margin: '0 auto' }}>
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: winWidth <= 640 ? '10px' : '20px',
          left: winWidth <= 640 ? '10px' : 'auto',
          zIndex: 9999,
          background: isLight ? '#0284c7' : '#0369a1',
          color: '#ffffff',
          padding: '12px 18px',
          borderRadius: '8px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          fontWeight: '600',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          <CheckCircle2 size={20} color="#38bdf8" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: winWidth <= 640 ? '16px' : '24px',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: winWidth <= 480 ? '36px' : '42px',
              height: winWidth <= 480 ? '36px' : '42px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              flexShrink: 0
            }}>
              <Trash2 size={winWidth <= 480 ? 20 : 24} color="#ef4444" />
            </div>
            <div>
              <h1 style={{ fontSize: winWidth <= 480 ? '1.2rem' : winWidth <= 640 ? '1.4rem' : '1.6rem', fontWeight: '800', margin: 0 }}>
                Recycle Bin & Data Vault
              </h1>
              <p style={{ margin: '4px 0 0 0', color: textSub, fontSize: '0.82rem' }}>
                Soft-deleted items are stored here dynamically when deleted from any CRM module. Restore item back or permanently purge.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', width: winWidth <= 640 ? '100%' : 'auto' }}>
          {recycledItems.length > 0 && (
            <button
              onClick={() => setShowEmptyConfirmModal(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#ef4444',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer',
                width: winWidth <= 640 ? '100%' : 'auto'
              }}
            >
              <Trash2 size={16} /> Empty Recycle Bin ({recycledItems.length})
            </button>
          )}
        </div>
      </div>

      {/* FILTER TABS & SEARCH BAR */}
      <div style={{
        background: bgCard,
        borderRadius: '12px',
        padding: winWidth <= 640 ? '12px' : '16px',
        border: `1px solid ${borderCol}`,
        marginBottom: '20px',
        display: 'flex',
        flexDirection: winWidth <= 640 ? 'column' : 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: winWidth <= 640 ? 'stretch' : 'center',
        gap: '14px'
      }}>
        {/* Category Tabs */}
        <div
          className="horizontal-scroll-touch"
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: winWidth <= 768 ? 'nowrap' : 'wrap',
            overflowX: winWidth <= 768 ? 'auto' : 'visible',
            paddingBottom: winWidth <= 768 ? '6px' : '0',
            width: winWidth <= 640 ? '100%' : 'auto',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {['ALL', 'Lead', 'Customer', 'Project', 'Developer', 'Agreement', 'Cost Sheet', 'Billing', 'Visit Management'].map(cat => {
            const count = cat === 'ALL'
              ? recycledItems.length
              : recycledItems.filter(i => i.category === cat).length;
            const isSelected = filterCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => startTransition(() => { setFilterCategory(cat); setVisibleLimit(50); })}
                style={{
                  padding: '7px 14px',
                  borderRadius: '20px',
                  border: isSelected ? '1px solid #38bdf8' : `1px solid ${borderCol}`,
                  background: isSelected ? 'rgba(56, 189, 248, 0.15)' : (isLight ? '#f8fafc' : '#0f172a'),
                  color: isSelected ? '#38bdf8' : textSub,
                  fontWeight: isSelected ? '700' : '500',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <span>{cat === 'ALL' ? 'All Categories' : cat}</span>
                <span style={{
                  background: isSelected ? '#0284c7' : (isLight ? '#cbd5e1' : '#334155'),
                  color: isSelected ? '#ffffff' : textMain,
                  borderRadius: '10px',
                  padding: '1px 7px',
                  fontSize: '0.72rem',
                  fontWeight: '700'
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search input */}
        <div style={{ position: 'relative', width: winWidth <= 640 ? '100%' : 'auto', minWidth: winWidth <= 640 ? '0' : '280px', flexGrow: winWidth <= 640 ? 1 : 0 }}>
          <Search size={16} color={textSub} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search deleted records..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px 8px 36px',
              borderRadius: '8px',
              border: `1px solid ${borderCol}`,
              background: isLight ? '#f8fafc' : '#020617',
              color: textMain,
              fontSize: '0.85rem',
              outline: 'none'
            }}
          />
        </div>
      </div>

        {/* BULK SELECTION ACTION BAR */}
      {selectedItemIds.length > 0 && (
        <div style={{
          background: isLight ? '#e0f2fe' : '#0c4a6e',
          border: '1.5px solid #0284c7',
          borderRadius: '10px',
          padding: '12px 16px',
          marginBottom: '16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontWeight: '800', color: isLight ? '#0369a1' : '#38bdf8', fontSize: '0.88rem' }}>
              ☑️ {selectedItemIds.length} item(s) selected
            </span>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={handleBulkRestore}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '6px',
                background: '#10b981',
                color: '#ffffff',
                border: 'none',
                fontWeight: '800',
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={15} /> Restore Selected ({selectedItemIds.length})
            </button>

            <button
              onClick={handleBulkPurge}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '6px',
                background: '#ef4444',
                color: '#ffffff',
                border: 'none',
                fontWeight: '800',
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={15} /> Purge Selected ({selectedItemIds.length})
            </button>

            <button
              onClick={() => setSelectedItemIds([])}
              style={{
                padding: '7px 12px',
                borderRadius: '6px',
                background: isLight ? '#cbd5e1' : '#334155',
                color: isLight ? '#0f172a' : '#ffffff',
                border: 'none',
                fontWeight: '700',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* RECYCLE BIN ITEMS TABLE / LIST */}
      <div style={{
        background: bgCard,
        borderRadius: '12px',
        border: `1px solid ${borderCol}`,
        overflow: 'hidden'
      }}>
        {filteredItems.length === 0 ? (
          <div style={{ padding: winWidth <= 640 ? '40px 16px' : '60px 20px', textAlign: 'center', color: textSub }}>
            <Trash2 size={48} color="#94a3b8" style={{ marginBottom: '12px', opacity: 0.5 }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', margin: '0 0 6px 0', color: textMain }}>
              No Deleted Items Found
            </h3>
            <p style={{ fontSize: '0.875rem', margin: 0 }}>
              {recycledItems.length === 0
                ? 'Your Recycle Bin is empty! Any records deleted from Leads, Customers, Projects, Agreements, Cost Sheets, Billing, or Visit Management will automatically be stored here.'
                : 'No items match your search filter.'}
            </p>
          </div>
        ) : winWidth <= 768 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '12px' }}>
            {filteredItems.slice(0, visibleLimit).map(item => (
              <div
                key={item.id}
                style={{
                  background: selectedItemIds.includes(item.id) ? (isLight ? 'rgba(56, 189, 248, 0.12)' : 'rgba(56, 189, 248, 0.18)') : (isLight ? '#f8fafc' : '#020617'),
                  border: selectedItemIds.includes(item.id) ? '1.5px solid #0284c7' : `1px solid ${borderCol}`,
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="checkbox"
                      checked={selectedItemIds.includes(item.id)}
                      onChange={() => handleToggleSelectItem(item.id)}
                      style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                    />
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      background: isLight ? '#ffffff' : '#1e293b',
                      border: `1px solid ${borderCol}`,
                      fontSize: '0.78rem',
                      fontWeight: '700'
                    }}>
                      {getCategoryIcon(item.category)}
                      <span>{item.category}</span>
                    </div>
                  </div>

                  <span style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: '800', fontSize: '0.8rem' }}>
                    {item.id}
                  </span>
                </div>

                <div>
                  <strong style={{ fontSize: '0.92rem', color: textMain, display: 'block', marginBottom: '2px' }}>
                    {item.title}
                  </strong>
                  <p style={{ fontSize: '0.78rem', color: textSub, margin: 0 }}>
                    {item.details}
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.78rem', color: textSub, background: isLight ? '#ffffff' : '#1e293b', padding: '8px 10px', borderRadius: '6px', border: `1px solid ${borderCol}` }}>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: textSub, textTransform: 'uppercase' }}>ORIGINAL VAULT</span>
                    <span style={{ fontWeight: '600', color: textMain }}>{item.originalLocation}</span>
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: textSub, textTransform: 'uppercase' }}>DELETED BY / DATE</span>
                    <span style={{ fontWeight: '600', color: textMain }}>{item.deletedBy}</span>
                    <span style={{ display: 'block', fontSize: '0.72rem', color: '#fbbf24' }}>{item.deletedAt}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', borderTop: `1px solid ${borderCol}`, paddingTop: '10px' }}>
                  <button
                    onClick={() => handleRestore(item)}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px',
                      borderRadius: '6px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      fontWeight: '700',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <RotateCcw size={14} /> Restore
                  </button>

                  <button
                    onClick={() => setItemToPurge(item)}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px',
                      borderRadius: '6px',
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#ef4444',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      fontWeight: '700',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={14} /> Purge
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{
                  background: isLight ? '#f1f5f9' : '#020617',
                  borderBottom: `1px solid ${borderCol}`,
                  color: textSub,
                  fontWeight: '700',
                  fontSize: '0.78rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}>
                  <th style={{ padding: '12px 14px', width: '40px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                      title={isAllSelected ? "Deselect All" : "Select All Items"}
                    />
                  </th>
                  <th style={{ padding: '12px 16px' }}>Item ID / Record Title</th>
                  <th style={{ padding: '12px 16px' }}>Category</th>
                  <th style={{ padding: '12px 16px' }}>Original Vault</th>
                  <th style={{ padding: '12px 16px' }}>Deleted By</th>
                  <th style={{ padding: '12px 16px' }}>Date Deleted</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.slice(0, visibleLimit).map(item => (
                  <tr key={item.id} style={{
                    borderBottom: `1px solid ${borderCol}`,
                    background: selectedItemIds.includes(item.id) ? (isLight ? 'rgba(56, 189, 248, 0.08)' : 'rgba(56, 189, 248, 0.15)') : 'transparent',
                    transition: 'background 0.15s ease'
                  }}>
                    <td style={{ padding: '14px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={selectedItemIds.includes(item.id)}
                        onChange={() => handleToggleSelectItem(item.id)}
                        style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0284c7' }}
                      />
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: '700', color: textMain, marginBottom: '2px' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: textSub }}>
                        <span style={{ fontFamily: 'monospace', color: '#38bdf8', marginRight: '8px' }}>{item.id}</span>
                        • {item.details}
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: isLight ? '#f1f5f9' : '#1e293b',
                        border: `1px solid ${borderCol}`,
                        fontSize: '0.78rem',
                        fontWeight: '600'
                      }}>
                        {getCategoryIcon(item.category)}
                        <span>{item.category}</span>
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px', color: textSub, fontSize: '0.82rem' }}>
                      {item.originalLocation}
                    </td>

                    <td style={{ padding: '14px 16px', color: textMain, fontSize: '0.82rem', fontWeight: '500' }}>
                      {item.deletedBy}
                    </td>

                    <td style={{ padding: '14px 16px', color: textSub, fontSize: '0.82rem' }}>
                      {item.deletedAt}
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button
                          onClick={() => handleRestore(item)}
                          title="Restore Record back to original CRM module"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: '#10b981',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            fontWeight: '700',
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          <RotateCcw size={14} /> Restore
                        </button>

                        <button
                          onClick={() => setItemToPurge(item)}
                          title="Permanently Purge Record"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#ef4444',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            fontWeight: '700',
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Trash2 size={14} /> Purge
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filteredItems.length > visibleLimit && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '14px' }}>
            <button
              type="button"
              onClick={() => startTransition(() => setVisibleLimit(prev => prev + 50))}
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                border: 'none',
                padding: '8px 18px',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              Load More Deleted Items ({filteredItems.length - visibleLimit} remaining)
            </button>
          </div>
        )}
      </div>

      {/* SINGLE ITEM PURGE CONFIRM MODAL */}
      {itemToPurge && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '20px'
        }}>
          <div style={{
            background: bgCard,
            border: '1px solid rgba(239, 68, 68, 0.5)',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: winWidth <= 640 ? '16px' : '24px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertTriangle size={22} color="#ef4444" />
              </div>
              <h3 style={{ margin: 0, fontSize: winWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '800', color: textMain }}>
                Permanent Purge Confirmation
              </h3>
            </div>

            <p style={{ fontSize: '0.9rem', color: textSub, lineHeight: 1.5, marginBottom: '16px' }}>
              Are you sure you want to permanently purge <strong style={{ color: textMain }}>"{itemToPurge.title}"</strong> ({itemToPurge.id})? This action cannot be undone.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                onClick={() => setItemToPurge(null)}
                style={{
                  flex: winWidth <= 640 ? 1 : 'initial',
                  padding: '9px 16px',
                  borderRadius: '6px',
                  background: isLight ? '#e2e8f0' : '#1e293b',
                  color: textMain,
                  border: 'none',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPurge}
                style={{
                  flex: winWidth <= 640 ? 1 : 'initial',
                  padding: '9px 16px',
                  borderRadius: '6px',
                  background: '#ef4444',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Yes, Purge Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EMPTY ALL CONFIRM MODAL */}
      {showEmptyConfirmModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '20px'
        }}>
          <div style={{
            background: bgCard,
            border: '1px solid rgba(239, 68, 68, 0.5)',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: winWidth <= 640 ? '16px' : '24px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <AlertTriangle size={22} color="#ef4444" />
              </div>
              <h3 style={{ margin: 0, fontSize: winWidth <= 640 ? '1.05rem' : '1.2rem', fontWeight: '800', color: textMain }}>
                Empty Recycle Bin
              </h3>
            </div>

            <p style={{ fontSize: '0.9rem', color: textSub, lineHeight: 1.5, marginBottom: '16px' }}>
              This will permanently delete all <strong style={{ color: '#ef4444' }}>{recycledItems.length} items</strong> currently in the Recycle Bin.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                onClick={() => setShowEmptyConfirmModal(false)}
                style={{
                  flex: winWidth <= 640 ? 1 : 'initial',
                  padding: '9px 16px',
                  borderRadius: '6px',
                  background: isLight ? '#e2e8f0' : '#1e293b',
                  color: textMain,
                  border: 'none',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleEmptyBin}
                style={{
                  flex: winWidth <= 640 ? 1 : 'initial',
                  padding: '9px 16px',
                  borderRadius: '6px',
                  background: '#ef4444',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: '700',
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Empty Entire Bin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
