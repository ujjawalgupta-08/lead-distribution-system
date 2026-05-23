import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Lead from '@/lib/models/Lead';
import { allocateLead } from '@/lib/allocation';
import sseEmitter from '@/lib/events';

export async function POST() {
  try {
    await dbConnect();

    const services = [1, 2, 3];
    const results = [];

    // Generate 10 leads concurrently
    const promises = Array.from({ length: 10 }, async (_, i) => {
      const serviceId = services[i % 3];
      const phone = `TEST${Date.now()}${i}${Math.floor(Math.random() * 1000)}`;

      try {
        const lead = await Lead.create({
          name: `Test User ${i + 1}`,
          phone,
          city: 'Test City',
          serviceId,
          description: `Auto-generated test lead #${i + 1}`,
        });

        const assignments = await allocateLead(lead._id, lead.serviceId);

        // Emit SSE event
        sseEmitter.emit('new-assignment', { leadId: lead._id, assignments });

        return {
          success: true,
          leadId: lead._id,
          serviceId,
          assignedTo: assignments.map(a => `Provider ${a.providerId}`),
        };
      } catch (err) {
        return {
          success: false,
          serviceId,
          error: err.message,
        };
      }
    });

    const settled = await Promise.all(promises);

    return NextResponse.json({
      message: '10 leads generation completed',
      results: settled,
      successCount: settled.filter(r => r.success).length,
      failCount: settled.filter(r => !r.success).length,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
