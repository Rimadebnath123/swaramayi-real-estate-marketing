import { Router } from 'express';
import { 
  getCustomers, checkDuplicateCustomer, createCustomer, updateCustomer, deleteCustomer, getCustomer360, 
  submitTransferRequest, handleTransferApproval, smartSearch,
  getMongoDBSync, syncMongoDB, purgeRecycledItem, purgeAllRecycledItems, getNextSequenceCode, cachePropertyLocations,
  upsertSingleInvoice, deleteSingleInvoice, upsertSingleCostSheet, upsertSingleSiteVisit,
  upsertSingleFollowup, upsertSingleMatchingRequest, upsertSingleLead,
  atomicSourcingHandoff, deleteSingleSourcingRequest
} from '../controllers/crm.controller.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/customers', verifyToken, getCustomers);
router.post('/customers/check-duplicate', verifyToken, checkDuplicateCustomer);
router.post('/customers', verifyToken, createCustomer);
router.put('/customers/:id', verifyToken, updateCustomer);
router.delete('/customers/:id', verifyToken, deleteCustomer);
router.get('/customers/:id/360', verifyToken, getCustomer360);

router.post('/leads/transfer-request', verifyToken, submitTransferRequest);
router.post('/leads/transfer-approve', verifyToken, requireRole(['SUPER_ADMIN', 'BRANCH_MANAGER']), handleTransferApproval);

router.get('/search', verifyToken, smartSearch);

router.get('/sync', getMongoDBSync);
router.post('/sync', syncMongoDB);
router.put('/invoices/:invoiceNumber', verifyToken, upsertSingleInvoice);
router.delete('/invoices/:invoiceNumber', verifyToken, deleteSingleInvoice);
router.put('/cost-sheets/:costSheetId', verifyToken, upsertSingleCostSheet);
router.put('/site-visits/:id', verifyToken, upsertSingleSiteVisit);
router.put('/followups/:id', verifyToken, upsertSingleFollowup);
router.put('/matching-requests/:id', verifyToken, upsertSingleMatchingRequest);
router.post('/sourcing-handoff', verifyToken, atomicSourcingHandoff);
router.delete('/sourcing-requests/:id', verifyToken, deleteSingleSourcingRequest);
router.put('/leads/:id', verifyToken, upsertSingleLead);
router.post('/next-id', getNextSequenceCode);
router.post('/cache-locations', cachePropertyLocations);
router.post('/purge', verifyToken, purgeRecycledItem);
router.post('/purge-all', verifyToken, purgeAllRecycledItems);

export default router;

