import { redirect } from 'next/navigation';
import dbConnect from '@/lib/db';
import { User, MonthlyConfig, CheckIn } from '@/lib/models';
import { getSession } from '@/lib/session';
import { evaluateGroupStreak, formatYearMonth } from '@/lib/stateEngine';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  await dbConnect();
  
  const userId = await getSession();
  if (!userId) {
    redirect('/login');
  }

  // Fetch the active user
  const activeUser = await User.findById(userId).lean();
  if (!activeUser) {
    redirect('/login');
  }

  // Run lazy evaluation of streak state
  const rawGroup = await evaluateGroupStreak(activeUser.groupId.toString());
  if (!rawGroup) {
    redirect('/login');
  }

  // Fetch all users in the group
  const rawMembers = await User.find({ groupId: activeUser.groupId }).lean();

  // Fetch current month config
  const yearMonth = formatYearMonth(new Date());
  let rawConfig = await MonthlyConfig.findOne({ groupId: activeUser.groupId, yearMonth }).lean();
  if (!rawConfig) {
    const newConfig = await MonthlyConfig.create({
      groupId: activeUser.groupId,
      yearMonth,
      trackingType: 'daily',
      daysPerWeekRequired: 7,
      revivesRemaining: 3
    });
    rawConfig = newConfig.toObject();
  }

  // Fetch all check-ins for this group
  const rawCheckins = await CheckIn.find({ groupId: activeUser.groupId }).lean();

  // Map to client-safe objects
  const activeUserSafe = {
    _id: (activeUser as any)._id.toString(),
    username: activeUser.username,
    displayName: activeUser.displayName,
    avatarValue: activeUser.avatarValue
  };

  const groupSafe = {
    _id: rawGroup._id.toString(),
    name: rawGroup.name,
    currentStreak: rawGroup.currentStreak,
    highestStreak: rawGroup.highestStreak,
    streakStatus: rawGroup.streakStatus,
    pendingBreakDeadline: rawGroup.pendingBreakDeadline ? rawGroup.pendingBreakDeadline.toISOString() : null
  };

  const membersSafe = rawMembers.map((m: any) => ({
    _id: m._id.toString(),
    username: m.username,
    displayName: m.displayName,
    avatarValue: m.avatarValue
  }));

  const configSafe = {
    _id: rawConfig._id.toString(),
    trackingType: rawConfig.trackingType,
    daysPerWeekRequired: rawConfig.daysPerWeekRequired,
    revivesRemaining: rawConfig.revivesRemaining,
    yearMonth: rawConfig.yearMonth
  };

  const checkinsSafe = rawCheckins.map((c: any) => ({
    _id: c._id.toString(),
    userId: c.userId.toString(),
    date: c.date
  }));

  return (
    <DashboardClient
      activeUser={activeUserSafe}
      group={groupSafe}
      members={membersSafe}
      config={configSafe}
      checkins={checkinsSafe}
    />
  );
}
