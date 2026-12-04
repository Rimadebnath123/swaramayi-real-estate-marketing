import 'dotenv/config';
import mongoose from 'mongoose';
import { connectMongoDB } from './mongoose.js';
import {
  UserModel,
  BranchModel,
  TeamModel,
  FileModel,
  AgencyBankDetailModel,
  RolePermissionModel,
  CustomRoleModel,
  PropertyModel,
  PropertyUnitModel,
  ParkingStockModel,
  DeveloperModel,
  VerifiedDevProjectModel,
  CustomerModel,
  LeadModel,
  MatchingRequestModel,
  FollowupModel,
  SourcingRequestModel,
  CostSheetModel,
  CostSheetShareModel,
  SiteVisitModel,
  VisitFeedbackModel,
  RatingInviteModel,
  BookingModel,
  AgreementModel,
  ProjectVisitAgreementModel,
  InvoiceModel,
  BrokerageModel,
  RecycleBinModel,
  NotificationModel,
  WebsiteFavoriteModel,
  UserSessionModel,
  CounterModel,
  VALID_SEQUENCE_TYPES
} from './mongoPersistence.js';

/**
 * One-time guarded MongoDB business-data reset utility.
 * Preserves: users, branches, teams, files, agency_bank_details, role_permissions, custom_roles.
 * Clears: all leads, customers, properties, matching, cost sheets, visits, bookings, agreements,
 * invoices, follow-ups, sourcing requests, recycle bin, notifications, and resets all counters to 0.
 *
 * Usage: npx tsx src/db/resetBusinessData.ts --confirm-reset
 */
async function runReset() {
  if (!process.argv.includes('--confirm-reset')) {
    console.error('❌ Aborted: Pass --confirm-reset to execute MongoDB business data reset.');
    process.exit(1);
  }

  const connected = await connectMongoDB();
  if (!connected || mongoose.connection.readyState !== 1) {
    console.error('❌ Could not connect to MongoDB Atlas. Check MONGODB_URI.');
    process.exit(1);
  }

  const preservedModels: Array<{ name: string; model: mongoose.Model<any> }> = [
    { name: 'users', model: UserModel },
    { name: 'branches', model: BranchModel },
    { name: 'teams', model: TeamModel },
    { name: 'files', model: FileModel },
    { name: 'agency_bank_details', model: AgencyBankDetailModel },
    { name: 'role_permissions', model: RolePermissionModel },
    { name: 'custom_roles', model: CustomRoleModel }
  ];

  const wipeModels: Array<{ name: string; model: mongoose.Model<any> }> = [
    { name: 'leads', model: LeadModel },
    { name: 'customers', model: CustomerModel },
    { name: 'properties', model: PropertyModel },
    { name: 'property_units', model: PropertyUnitModel },
    { name: 'parking_stocks', model: ParkingStockModel },
    { name: 'developers', model: DeveloperModel },
    { name: 'verified_dev_projects', model: VerifiedDevProjectModel },
    { name: 'matching_requests', model: MatchingRequestModel },
    { name: 'followups', model: FollowupModel },
    { name: 'sourcing_requests', model: SourcingRequestModel },
    { name: 'cost_sheets', model: CostSheetModel },
    { name: 'cost_sheet_shares', model: CostSheetShareModel },
    { name: 'site_visits', model: SiteVisitModel },
    { name: 'visit_feedbacks', model: VisitFeedbackModel },
    { name: 'rating_invites', model: RatingInviteModel },
    { name: 'bookings', model: BookingModel },
    { name: 'agreements', model: AgreementModel },
    { name: 'pva_agreements', model: ProjectVisitAgreementModel },
    { name: 'invoices', model: InvoiceModel },
    { name: 'brokerage_records', model: BrokerageModel },
    { name: 'recycle_bin', model: RecycleBinModel },
    { name: 'notifications', model: NotificationModel },
    { name: 'website_favorites', model: WebsiteFavoriteModel },
    { name: 'user_sessions', model: UserSessionModel }
  ];

  console.log('\n--- PRESERVED COLLECTIONS (BEFORE) ---');
  for (const entry of preservedModels) {
    const count = await entry.model.countDocuments({});
    console.log(`  KEEP ${entry.name}: ${count} docs`);
  }

  console.log('\n--- CLEARING BUSINESS & TRANSACTIONAL COLLECTIONS ---');
  for (const entry of wipeModels) {
    const res = await entry.model.deleteMany({});
    console.log(`  CLEARED ${entry.name}: deleted ${res.deletedCount ?? 0} docs`);
  }

  console.log('\n--- RESETTING SEQUENCE COUNTERS TO 0 (NEXT ID = 000001) ---');
  await CounterModel.deleteMany({});
  await CounterModel.bulkWrite(
    VALID_SEQUENCE_TYPES.map((type) => ({
      updateOne: {
        filter: { _id: type },
        update: { $set: { seq: 0 } },
        upsert: true
      }
    }))
  );
  console.log(`  RESET ${VALID_SEQUENCE_TYPES.length} sequence counters to 0: ${VALID_SEQUENCE_TYPES.join(', ')}`);

  console.log('\n--- PRESERVED COLLECTIONS (AFTER) ---');
  for (const entry of preservedModels) {
    const count = await entry.model.countDocuments({});
    console.log(`  VERIFIED ${entry.name}: ${count} docs`);
  }

  await mongoose.disconnect();
  console.log('\n✅ MongoDB reset complete. Restart backend server (pm2 restart swaramayi-backend) and refresh browser.');
}

runReset().catch(async (err) => {
  console.error('❌ Reset failed:', err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
