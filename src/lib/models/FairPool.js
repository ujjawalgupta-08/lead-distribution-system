import mongoose from 'mongoose';

const FairPoolSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true, unique: true },
  providerIds: [{ type: Number }],
});

export default mongoose.models.FairPool || mongoose.model('FairPool', FairPoolSchema);
