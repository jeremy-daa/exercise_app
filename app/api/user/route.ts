import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import { User, Group } from '@/lib/models';
import { getSession } from '@/lib/session';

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
    const { displayName, groupName } = body;

    // Validate and update User displayName
    if (displayName !== undefined) {
      const trimmedName = displayName.trim();
      if (trimmedName.length === 0) {
        return NextResponse.json({ success: false, error: 'Display name cannot be empty' }, { status: 400 });
      }
      if (trimmedName.length > 20) {
        return NextResponse.json({ success: false, error: 'Display name cannot exceed 20 characters' }, { status: 400 });
      }
      user.displayName = trimmedName;
      await user.save();
    }

    // Validate and update Group name
    let updatedGroup = null;
    if (groupName !== undefined) {
      const trimmedGroupName = groupName.trim();
      if (trimmedGroupName.length === 0) {
        return NextResponse.json({ success: false, error: 'Group name cannot be empty' }, { status: 400 });
      }
      const group = await Group.findById(user.groupId);
      if (group) {
        group.name = trimmedGroupName;
        await group.save();
        updatedGroup = group;
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        _id: user._id.toString(),
        username: user.username,
        displayName: user.displayName,
        avatarValue: user.avatarValue
      },
      group: updatedGroup ? {
        _id: updatedGroup._id.toString(),
        name: updatedGroup.name,
        currentStreak: updatedGroup.currentStreak,
        highestStreak: updatedGroup.highestStreak,
        streakStatus: updatedGroup.streakStatus,
        pendingBreakDeadline: updatedGroup.pendingBreakDeadline ? updatedGroup.pendingBreakDeadline.toISOString() : null
      } : undefined
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
