import dbConnect from '@/lib/mongodb';
import Lead from '@/lib/models/Lead';
import LeadAssignment from '@/lib/models/LeadAssignment';
import MandatoryRule from '@/lib/models/MandatoryRule';
import FairPool from '@/lib/models/FairPool';
import AllocationCursor from '@/lib/models/AllocationCursor';
import mongoose from 'mongoose';

const TOTAL_ASSIGNMENTS = 3;

/**
 * Get the count of assignments for a provider in the current month.
 */
async function getMonthlyCount(providerId, session) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const count = await LeadAssignment.countDocuments({
    providerId,
    assignedAt: { $gte: startOfMonth, $lt: endOfMonth },
  }).session(session);

  return count;
}

/**
 * Allocate a lead to exactly 3 providers.
 * - Mandatory providers first (if quota available)
 * - Remaining slots filled via round-robin from fair pool
 * - All within a MongoDB transaction for concurrency safety
 */
export async function allocateLead(leadId, serviceId) {
  await dbConnect();

  const maxRetries = 10;
  let attempt = 0;

  while (attempt < maxRetries) {
    attempt++;
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const assignedProviders = [];

      // Step 1: Get mandatory providers for this service
      const mandatoryRules = await MandatoryRule.find({ serviceId }).session(session);

      for (const rule of mandatoryRules) {
        if (assignedProviders.length >= TOTAL_ASSIGNMENTS) break;

        const count = await getMonthlyCount(rule.providerId, session);
        if (count < 10) {
          assignedProviders.push({ providerId: rule.providerId, isMandatory: true });
        }
      }

      // Step 2: Fill remaining slots from fair pool using round-robin
      const remainingSlots = TOTAL_ASSIGNMENTS - assignedProviders.length;

      if (remainingSlots > 0) {
        const fairPool = await FairPool.findOne({ serviceId }).session(session);
        if (!fairPool || fairPool.providerIds.length === 0) {
          throw new Error(`No fair pool configured for service ${serviceId}`);
        }

        const poolProviders = fairPool.providerIds;

        // Atomically get and increment the cursor
        const cursor = await AllocationCursor.findOneAndUpdate(
          { serviceId },
          { $inc: { currentIndex: remainingSlots } },
          { returnDocument: 'before', session }
        );

        if (!cursor) {
          throw new Error(`No allocation cursor found for service ${serviceId}`);
        }

        let cursorPos = cursor.currentIndex;
        let filled = 0;
        let attempts = 0;
        const maxAttempts = poolProviders.length * 2; // prevent infinite loop

        while (filled < remainingSlots && attempts < maxAttempts) {
          const providerNum = poolProviders[cursorPos % poolProviders.length];
          cursorPos++;
          attempts++;

          // Skip if already assigned (mandatory)
          if (assignedProviders.some(a => a.providerId === providerNum)) {
            continue;
          }

          // Check monthly quota
          const count = await getMonthlyCount(providerNum, session);
          if (count >= 10) {
            continue;
          }

          assignedProviders.push({ providerId: providerNum, isMandatory: false });
          filled++;
        }

        // Update cursor to actual position consumed (may differ if we skipped providers)
        if (cursorPos !== cursor.currentIndex + remainingSlots) {
          await AllocationCursor.updateOne(
            { serviceId },
            { $set: { currentIndex: cursorPos } },
            { session }
          );
        }
      }

      // Step 3: Insert all assignments
      const assignments = assignedProviders.map(a => ({
        leadId,
        providerId: a.providerId,
        serviceId,
        isMandatory: a.isMandatory,
        assignedAt: new Date(),
      }));

      await LeadAssignment.insertMany(assignments, { session });

      await session.commitTransaction();
      return assignments;
    } catch (error) {
      await session.abortTransaction();
      
      const isTransient = error.errorLabels?.includes('TransientTransactionError') || 
                          error.message?.includes('Write conflict') ||
                          error.message?.includes('WriteConflict') ||
                          error.code === 112;

      if (isTransient && attempt < maxRetries) {
        console.warn(`[Concurrency Handler] Write conflict on Service ${serviceId} (attempt ${attempt}/${maxRetries}). Retrying in a few ms...`);
        await new Promise(resolve => setTimeout(resolve, Math.random() * 200 + 50));
        continue;
      }
      throw error;
    } finally {
      session.endSession();
    }
  }
}
