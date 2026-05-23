import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load env from .env.local
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('MONGODB_URI not found in .env.local');
  process.exit(1);
}

// Define schemas inline to avoid import issues
const ServiceSchema = new mongoose.Schema({
  serviceNumber: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
});

const ProviderSchema = new mongoose.Schema({
  providerNumber: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  monthlyQuota: { type: Number, required: true, default: 10 },
});

const MandatoryRuleSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true },
  providerId: { type: Number, required: true },
});

const FairPoolSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true, unique: true },
  providerIds: [{ type: Number }],
});

const AllocationCursorSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true, unique: true },
  currentIndex: { type: Number, required: true, default: 0 },
});

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected!');

  const Service = mongoose.model('Service', ServiceSchema);
  const Provider = mongoose.model('Provider', ProviderSchema);
  const MandatoryRule = mongoose.model('MandatoryRule', MandatoryRuleSchema);
  const FairPool = mongoose.model('FairPool', FairPoolSchema);
  const AllocationCursor = mongoose.model('AllocationCursor', AllocationCursorSchema);

  // Clear existing data
  console.log('Clearing existing data...');
  await Service.deleteMany({});
  await Provider.deleteMany({});
  await MandatoryRule.deleteMany({});
  await FairPool.deleteMany({});
  await AllocationCursor.deleteMany({});

  // Seed Services
  console.log('Seeding services...');
  await Service.insertMany([
    { serviceNumber: 1, name: 'Service 1' },
    { serviceNumber: 2, name: 'Service 2' },
    { serviceNumber: 3, name: 'Service 3' },
  ]);

  // Seed Providers
  console.log('Seeding providers...');
  await Provider.insertMany(
    Array.from({ length: 8 }, (_, i) => ({
      providerNumber: i + 1,
      name: `Provider ${i + 1}`,
      monthlyQuota: 10,
    }))
  );

  // Seed Mandatory Rules
  console.log('Seeding mandatory rules...');
  await MandatoryRule.insertMany([
    { serviceId: 1, providerId: 1 },
    { serviceId: 2, providerId: 5 },
    { serviceId: 3, providerId: 1 },
    { serviceId: 3, providerId: 4 },
  ]);

  // Seed Fair Pools
  console.log('Seeding fair pools...');
  await FairPool.insertMany([
    { serviceId: 1, providerIds: [2, 3, 4] },
    { serviceId: 2, providerIds: [6, 7, 8] },
    { serviceId: 3, providerIds: [2, 3, 5, 6, 7, 8] },
  ]);

  // Seed Allocation Cursors
  console.log('Seeding allocation cursors...');
  await AllocationCursor.insertMany([
    { serviceId: 1, currentIndex: 0 },
    { serviceId: 2, currentIndex: 0 },
    { serviceId: 3, currentIndex: 0 },
  ]);

  console.log('\n✅ Seed completed successfully!');
  console.log('Services: 3');
  console.log('Providers: 8');
  console.log('Mandatory Rules: 4');
  console.log('Fair Pools: 3');
  console.log('Allocation Cursors: 3');

  await mongoose.disconnect();
  console.log('Disconnected from MongoDB.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
