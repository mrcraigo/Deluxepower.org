export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin-auth';
import { getAllBookings, getBookingById, createBooking } from '@/lib/bookings';
import { SERVICES, quoteFor } from '@/lib/data';

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    const booking = await getBookingById(id);
    if (!booking) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ booking });
  }
  if (!isAdmin(req)) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const bookings = await getAllBookings();
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      serviceId, customerName, customerEmail, customerPhone,
      address, suburb, date, timeSlot, notes,
    } = body;

    if (!serviceId || !customerName || !customerEmail || !date || !timeSlot) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const service = SERVICES.find((s) => s.id === serviceId);
    if (!service) return NextResponse.json({ error: 'Unknown service' }, { status: 400 });

    const booking = await createBooking({
      serviceId: service.id,
      serviceName: service.name,
      customerName,
      customerEmail,
      customerPhone,
      address,
      suburb,
      date,
      timeSlot,
      notes: notes ?? '',
      ...quoteFor(service),
    });

    return NextResponse.json({ bookingId: booking.id, booking });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
