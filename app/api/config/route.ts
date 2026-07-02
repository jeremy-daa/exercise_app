import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { User, MonthlyConfig } from '@/lib/models';
import { getSession } from '@/lib/session';
import { evaluateGroupStreak, formatYearMonth } from '@/lib/stateEngine';

export async function GET() {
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

    const yearMonth = formatYearMonth(new Date());
    let config = await MonthlyConfig.findOne({ groupId: user.groupId, yearMonth });
    if (!config) {
      config = await MonthlyConfig.create({
        groupId: user.groupId,
        yearMonth,
        trackingType: 'daily',
        daysPerWeekRequired: 7,
        revivesRemaining: 3
      });
    }

    return NextResponse.json({ success: true, config });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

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

    const body = await req.json().catch(() => ({}));
    const { trackingType, daysPerWeekRequired } = body;

    if (trackingType && !['daily', 'weekly_target'].includes(trackingType)) {
      return NextResponse.json({ success: false, error: 'Invalid tracking type' }, { status: 400 });
    }

    const yearMonth = formatYearMonth(new Date());
    let config = await MonthlyConfig.findOne({ groupId: user.groupId, yearMonth });
    
    if (config) {
      if (trackingType) config.trackingType = trackingType;
      if (daysPerWeekRequired !== undefined) config.daysPerWeekRequired = daysPerWeekRequired;
      await config.save();
    } else {
      config = await MonthlyConfig.create({
        groupId: user.groupId,
        yearMonth,
        trackingType: trackingType || 'daily',
        daysPerWeekRequired: daysPerWeekRequired !== undefined ? daysPerWeekRequired : 7,
        revivesRemaining: 3
      });
    }

    // Force evaluation under the new settings
    const updatedGroup = await evaluateGroupStreak(user.groupId.toString());

    return NextResponse.json({ success: true, config, group: updatedGroup });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
