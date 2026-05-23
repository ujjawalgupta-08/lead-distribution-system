import mongoose from 'mongoose';

const MandatoryRuleSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true },
  providerId: { type: Number, required: true },
});

MandatoryRuleSchema.index({ serviceId: 1 });

export default mongoose.models.MandatoryRule || mongoose.model('MandatoryRule', MandatoryRuleSchema);
