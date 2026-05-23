import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Lead from '@/lib/models/Lead';
import { allocateLead } from '@/lib/allocation';
import sseEmitter from '@/lib/events';

export async function POST(request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { name, phone, city, serviceId, description } = body;

    // Validation
    if (!name || !phone || !city || !serviceId) {
      return NextResponse.json(
        { error: 'Name, phone, city, and service are required.' },
        { status: 400 }
      );
    }

    // Create the lead (unique index on phone+serviceId will catch duplicates)
    let lead;
    try {
      lead = await Lead.create({
        name,
        phone: phone.trim(),
        city,
        serviceId: Number(serviceId),
        description: description || '',
      });
    } catch (err) {
      if (err.code === 11000) {
        return NextResponse.json(
          { error: 'You have already submitted an enquiry for this service.' },
          { status: 409 }
        );
      }
      throw err;
    }

    // Allocate to providers
    const assignments = await allocateLead(lead._id, lead.serviceId);

    // Emit SSE event for real-time dashboard update
    sseEmitter.emit('new-assignment', { leadId: lead._id, assignments });

    return NextResponse.json({
      success: true,
      message: 'Lead submitted and assigned successfully.',
      lead: { id: lead._id, name: lead.name, serviceId: lead.serviceId },
      assignedTo: assignments.map(a => `Provider ${a.providerId}`),
    });
  } catch (error) {
    console.error('Lead creation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
