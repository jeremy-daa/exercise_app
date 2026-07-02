import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { User, Group, MonthlyConfig } from '@/lib/models';
import { getSession } from '@/lib/session';
import { formatYearMonth } from '@/lib/stateEngine';

export async function POST() {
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

    const group = await Group.findById(user.groupId);
    if (!group) {
      return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
    }

    if (group.streakStatus !== 'PENDING_BREAK') {
      return NextResponse.json({ success: false, error: 'Group is not in PENDING_BREAK status' }, { status: 400 });
    }

    const yearMonth = formatYearMonth(new Date());
    const config = await MonthlyConfig.findOne({ groupId: group._id, yearMonth });
    if (!config || config.revivesRemaining <= 0) {
      return NextResponse.json({ success: false, error: 'No revives remaining for this month' }, { status: 400 });
    }

    // Deduct revive & restore active state
    config.revivesRemaining -= 1;
    await config.save();

    group.streakStatus = 'ACTIVE';
    group.pendingBreakDeadline = null;
    await group.save();

    return NextResponse.json({
      success: true,
      group,
      config
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
