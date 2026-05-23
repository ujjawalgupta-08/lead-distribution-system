import mongoose from 'mongoose';

const ProviderSchema = new mongoose.Schema({
  providerNumber: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  monthlyQuota: { type: Number, required: true, default: 10 },
});

export default mongoose.models.Provider || mongoose.model('Provider', ProviderSchema);
