import dbConnect from './db';
import { Group, User, CheckIn, MonthlyConfig, IGroup } from './models';

// Helper: Get YYYY-MM-DD for a given Date object in local time
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Helper: Get YYYY-MM for a given Date object
export function formatYearMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

// Helper: Add days to a date
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Helper: Get Monday of the week for a given Date
export function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
  const monday = new Date(date.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export async function evaluateGroupStreak(groupId: string): Promise<IGroup | null> {
  await dbConnect();

  const group = await Group.findById(groupId);
  if (!group) return null;

  const users = await User.find({ groupId: group._id });
  if (users.length < 2) {
    // Need at least 2 users for a partnership streak
    group.currentStreak = 0;
    group.streakStatus = 'ACTIVE';
    group.pendingBreakDeadline = null;
    await group.save();
    return group;
  }

  const now = new Date();
  const todayStr = formatDate(now);
  const currentMonthStr = formatYearMonth(now);

  // Get MonthlyConfig
  let config = await MonthlyConfig.findOne({ groupId: group._id, yearMonth: currentMonthStr });
  if (!config) {
    // Fallback to default config
    config = await MonthlyConfig.create({
      groupId: group._id,
      yearMonth: currentMonthStr,
      trackingType: 'daily',
      daysPerWeekRequired: 7,
      revivesRemaining: 3,
    });
  }

  const userIds = users.map(u => u._id);

  if (config.trackingType === 'daily') {
    // ----------------------------------------------------
    // DAILY EVALUATION LOGIC
    // ----------------------------------------------------
    const yesterday = addDays(now, -1);
    const yesterdayStr = formatDate(yesterday);

    // 1. Check if yesterday was missed by either player
    const yesterdayCheckins = await CheckIn.find({
      groupId: group._id,
      date: yesterdayStr,
      userId: { $in: userIds }
    });

    const yesterdayMatchedUserIds = new Set(yesterdayCheckins.map(c => c.userId.toString()));
    const yesterdayMissed = yesterdayMatchedUserIds.size < userIds.length;

    // Check today's check-ins
    const todayCheckins = await CheckIn.find({
      groupId: group._id,
      date: todayStr,
      userId: { $in: userIds }
    });
    const todayMatchedUserIds = new Set(todayCheckins.map(c => c.userId.toString()));
    const todayCompleted = todayMatchedUserIds.size === userIds.length;

    if (yesterdayMissed) {
      // Someone missed yesterday!
      // The missed deadline was yesterday at 23:59:59
      const missedDeadline = new Date(yesterday);
      missedDeadline.setHours(23, 59, 59, 999);

      // Grace period deadline is 24 hours later (tonight at 23:59:59)
      const graceDeadline = new Date(missedDeadline.getTime() + 24 * 60 * 60 * 1000);

      if (group.streakStatus === 'ACTIVE') {
        // Shift to PENDING_BREAK
        group.streakStatus = 'PENDING_BREAK';
        group.pendingBreakDeadline = graceDeadline;
        await group.save();
      } else if (group.streakStatus === 'PENDING_BREAK') {
        // If we are currently past the grace deadline, it transitions to BROKEN
        if (now > (group.pendingBreakDeadline || graceDeadline)) {
          group.streakStatus = 'BROKEN';
          group.currentStreak = 0;
          group.pendingBreakDeadline = null;
          await group.save();
        }
      }
    } else {
      // Yesterday was successful!
      // If we were in PENDING_BREAK, restore to ACTIVE
      if (group.streakStatus === 'PENDING_BREAK') {
        group.streakStatus = 'ACTIVE';
        group.pendingBreakDeadline = null;
        await group.save();
      }
      
      // If we are BROKEN, we stay BROKEN until we start a new streak.
      // A new streak is started if both users check in today.
      if (group.streakStatus === 'BROKEN' && todayCompleted) {
        group.streakStatus = 'ACTIVE';
        group.currentStreak = 1;
        group.pendingBreakDeadline = null;
        await group.save();
      }
    }

    // 2. Recompute current and highest streak based on daily logs walking backwards
    if (group.streakStatus !== 'BROKEN') {
      let streakCount = 0;
      let checkDate = todayCompleted ? now : yesterday;
      
      // Safety limit: let's not loop infinitely, limit to 365 days
      for (let i = 0; i < 365; i++) {
        const dateStr = formatDate(checkDate);
        const dailyLogs = await CheckIn.find({
          groupId: group._id,
          date: dateStr,
          userId: { $in: userIds }
        });
        const matched = new Set(dailyLogs.map(l => l.userId.toString()));
        
        if (matched.size === userIds.length) {
          streakCount++;
          checkDate = addDays(checkDate, -1);
        } else {
          break;
        }
      }
      
      group.currentStreak = streakCount;
      if (streakCount > group.highestStreak) {
        group.highestStreak = streakCount;
      }
      await group.save();
    }

  } else {
    // ----------------------------------------------------
    // WEEKLY TARGET EVALUATION LOGIC
    // ----------------------------------------------------
    const thisMonday = getMonday(now);
    const prevMonday = addDays(thisMonday, -7);
    const prevSunday = addDays(thisMonday, -1);
    prevSunday.setHours(23, 59, 59, 999);

    // Calculate check-in count for previous week (prevMonday to prevSunday)
    // Query checkins in this period
    const prevWeekStartStr = formatDate(prevMonday);
    const prevWeekEndStr = formatDate(prevSunday);

    const prevCheckins = await CheckIn.find({
      groupId: group._id,
      date: { $gte: prevWeekStartStr, $lte: prevWeekEndStr },
      userId: { $in: userIds }
    });

    // Check if each user met the target
    let prevWeekSatisfied = true;
    for (const id of userIds) {
      const count = prevCheckins.filter(c => c.userId.toString() === id.toString()).length;
      if (count < config.daysPerWeekRequired) {
        prevWeekSatisfied = false;
        break;
      }
    }

    // Grace period for weekly target is Monday 23:59:59 (24h after Sunday 23:59:59)
    const graceDeadline = new Date(thisMonday);
    graceDeadline.setHours(23, 59, 59, 999);

    if (!prevWeekSatisfied) {
      if (group.streakStatus === 'ACTIVE') {
        group.streakStatus = 'PENDING_BREAK';
        group.pendingBreakDeadline = graceDeadline;
        await group.save();
      } else if (group.streakStatus === 'PENDING_BREAK') {
        if (now > (group.pendingBreakDeadline || graceDeadline)) {
          group.streakStatus = 'BROKEN';
          group.currentStreak = 0;
          group.pendingBreakDeadline = null;
          await group.save();
        }
      }
    } else {
      // Previous week satisfied! Restore to ACTIVE if pending
      if (group.streakStatus === 'PENDING_BREAK') {
        group.streakStatus = 'ACTIVE';
        group.pendingBreakDeadline = null;
        await group.save();
      }
    }

    // Calculate weekly streak
    if (group.streakStatus !== 'BROKEN') {
      let streakCount = 0;
      let checkMonday = thisMonday;

      // Check if current week is already completed (though we are in the middle of it)
      // Usually, the streak includes the current week if everyone has already completed their target,
      // or we just count completed weeks up to last week, plus the current week if safe.
      // Let's count back starting from previous week
      let currentWeekCompleted = true;
      const thisWeekCheckins = await CheckIn.find({
        groupId: group._id,
        date: { $gte: formatDate(thisMonday), $lte: todayStr },
        userId: { $in: userIds }
      });
      for (const id of userIds) {
        const count = thisWeekCheckins.filter(c => c.userId.toString() === id.toString()).length;
        if (count < config.daysPerWeekRequired) {
          currentWeekCompleted = false;
          break;
        }
      }

      let checkStartMonday = currentWeekCompleted ? thisMonday : prevMonday;

      // Walk back week by week (max 52 weeks)
      for (let w = 0; w < 52; w++) {
        const wStart = formatDate(checkStartMonday);
        const wEnd = formatDate(addDays(checkStartMonday, 6));

        const wCheckins = await CheckIn.find({
          groupId: group._id,
          date: { $gte: wStart, $lte: wEnd },
          userId: { $in: userIds }
        });

        let weekOk = true;
        for (const id of userIds) {
          const count = wCheckins.filter(c => c.userId.toString() === id.toString()).length;
          if (count < config.daysPerWeekRequired) {
            weekOk = false;
            break;
          }
        }

        if (weekOk) {
          streakCount++;
          checkStartMonday = addDays(checkStartMonday, -7);
        } else {
          break;
        }
      }

      group.currentStreak = streakCount;
      if (streakCount > group.highestStreak) {
        group.highestStreak = streakCount;
      }
      await group.save();
    }
  }

  return group;
}
