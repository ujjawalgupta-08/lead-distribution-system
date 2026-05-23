import mongoose from 'mongoose';

const AllocationCursorSchema = new mongoose.Schema({
  serviceId: { type: Number, required: true, unique: true },
  currentIndex: { type: Number, required: true, default: 0 },
});

export default mongoose.models.AllocationCursor || mongoose.model('AllocationCursor', AllocationCursorSchema);
