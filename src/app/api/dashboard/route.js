import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Provider from '@/lib/models/Provider';
import LeadAssignment from '@/lib/models/LeadAssignment';
import Lead from '@/lib/models/Lead';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await dbConnect();

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const providers = await Provider.find({}).sort({ providerNumber: 1 });

    const dashboardData = await Promise.all(
      providers.map(async (provider) => {
        const assignments = await LeadAssignment.find({
          providerId: provider.providerNumber,
          assignedAt: { $gte: startOfMonth, $lt: endOfMonth },
        }).sort({ assignedAt: -1 });

        // Get lead details for each assignment
        const leadsWithDetails = await Promise.all(
          assignments.map(async (assignment) => {
            const lead = await Lead.findById(assignment.leadId);
            return {
              assignmentId: assignment._id,
              leadId: assignment.leadId,
              providerId: assignment.providerId,
              serviceId: assignment.serviceId,
              isMandatory: assignment.isMandatory,
              assignedAt: assignment.assignedAt,
              lead: lead
                ? { name: lead.name, phone: lead.phone, city: lead.city, description: lead.description }
                : null,
            };
          })
        );

        return {
          providerNumber: provider.providerNumber,
          name: provider.name,
          monthlyQuota: provider.monthlyQuota,
          leadsReceived: assignments.length,
          remainingQuota: provider.monthlyQuota - assignments.length,
          assignments: leadsWithDetails,
        };
      })
    );

    return NextResponse.json({ providers: dashboardData });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
