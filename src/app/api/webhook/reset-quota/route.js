import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import LeadAssignment from '@/lib/models/LeadAssignment';
import AllocationCursor from '@/lib/models/AllocationCursor';
import WebhookLog from '@/lib/models/WebhookLog';
import Lead from '@/lib/models/Lead';
import mongoose from 'mongoose';

export async function POST(request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { idempotencyKey } = body;

    if (!idempotencyKey) {
      return NextResponse.json(
        { error: 'idempotencyKey is required' },
        { status: 400 }
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Check idempotency - has this key been processed before?
      const existing = await WebhookLog.findOne({ idempotencyKey }).session(session);

      if (existing) {
        await session.abortTransaction();
        session.endSession();
        return NextResponse.json({
          success: false,
          message: 'Webhook already processed (idempotent)',
          processedAt: existing.processedAt,
        });
      }

      // Log this webhook call FIRST to prevent race conditions
      await WebhookLog.create([{ idempotencyKey, action: 'reset-quota' }], { session });

      // Delete all lead assignments (effectively resetting quota)
      await LeadAssignment.deleteMany({}).session(session);

      // Also delete all leads so the form can be reused
      await Lead.deleteMany({}).session(session);

      // Reset all allocation cursors to 0
      await AllocationCursor.updateMany({}, { $set: { currentIndex: 0 } }).session(session);

      await session.commitTransaction();
      session.endSession();

      return NextResponse.json({
        success: true,
        message: 'All quotas reset successfully. All leads and assignments cleared.',
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
