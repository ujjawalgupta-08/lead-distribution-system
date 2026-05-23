import mongoose from 'mongoose';

const WebhookLogSchema = new mongoose.Schema({
  idempotencyKey: { type: String, required: true, unique: true },
  action: { type: String, required: true },
  processedAt: { type: Date, default: Date.now },
});

export default mongoose.models.WebhookLog || mongoose.model('WebhookLog', WebhookLogSchema);
