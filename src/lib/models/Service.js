import mongoose from 'mongoose';

const ServiceSchema = new mongoose.Schema({
  serviceNumber: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
});

export default mongoose.models.Service || mongoose.model('Service', ServiceSchema);
