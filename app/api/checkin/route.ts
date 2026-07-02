import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { User, CheckIn } from '@/lib/models';
import { getSession } from '@/lib/session';
import { evaluateGroupStreak, formatDate } from '@/lib/stateEngine';

export async function POST(req: NextRequest) {
  try {
    await dbConnect();
    const userId = await getSession();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    let { date } = body;
    if (!date) {
      date = formatDate(new Date());
    }

    // Check if check-in already exists for this user and date
    let checkin = await CheckIn.findOne({ userId, date });
    if (checkin) {
      return NextResponse.json({ success: false, error: 'Already checked in for this date' }, { status: 400 });
    }

    checkin = await CheckIn.create({
      userId,
      groupId: user.groupId,
      date
    });

    // Recalculate streak
    const updatedGroup = await evaluateGroupStreak(user.groupId.toString());

    return NextResponse.json({
      success: true,
      checkin,
      group: updatedGroup
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
