import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { User } from '@/lib/models';
import { setSession } from '@/lib/session';
import { hashPin, verifyPin } from '@/lib/crypto';

export async function POST(req: NextRequest) {
  try {
    await dbConnect();
    const body = await req.json().catch(() => ({}));
    const { userId, pin } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: 'User ID is required' }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    // Case 1: Initial check (no pin provided in request)
    if (pin === undefined || pin === null) {
      if (user.pin) {
        return NextResponse.json({ success: true, status: 'pin_required' });
      } else {
        return NextResponse.json({ success: true, status: 'pin_setup_required' });
      }
    }

    // Case 2: Pin is provided
    const pinStr = String(pin).trim();
    if (!/^\d{6}$/.test(pinStr)) {
      return NextResponse.json({ success: false, error: 'PIN must be exactly 6 digits' }, { status: 400 });
    }

    if (!user.pin) {
      // Setup new PIN
      user.pin = hashPin(pinStr);
      await user.save();
      await setSession(userId);
      return NextResponse.json({ success: true, status: 'logged_in', user });
    } else {
      // Validate existing PIN
      const isValid = verifyPin(pinStr, user.pin);
      if (!isValid) {
        return NextResponse.json({ success: false, error: 'Incorrect PIN' }, { status: 401 });
      }
      await setSession(userId);
      return NextResponse.json({ success: true, status: 'logged_in', user });
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
