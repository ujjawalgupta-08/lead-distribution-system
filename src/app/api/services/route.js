import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Service from '@/lib/models/Service';

export async function GET() {
  try {
    await dbConnect();
    const services = await Service.find({}).sort({ serviceNumber: 1 });
    return NextResponse.json({ services });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
