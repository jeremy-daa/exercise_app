import mongoose, { Schema, Document, Model } from 'mongoose';

// User Interface & Schema
export interface IUser extends Document {
  username: string;
  displayName: string;
  avatarType: 'preset' | 'custom';
  avatarValue: string;
  groupId: mongoose.Types.ObjectId;
  pin: string | null;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true, index: true },
  displayName: { type: String, required: true, maxlength: 20 },
  avatarType: { type: String, enum: ['preset', 'custom'], default: 'preset' },
  avatarValue: { type: String, required: true },
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', index: true },
  pin: { type: String, default: null },
  createdAt: { type: Date, default: Date.now }
});

// Group Interface & Schema
export interface IGroup extends Document {
  name: string;
  currentStreak: number;
  highestStreak: number;
  streakStatus: 'ACTIVE' | 'PENDING_BREAK' | 'BROKEN';
  pendingBreakDeadline: Date | null;
  createdAt: Date;
}

const GroupSchema = new Schema<IGroup>({
  name: { type: String, required: true },
  currentStreak: { type: Number, default: 0 },
  highestStreak: { type: Number, default: 0 },
  streakStatus: { 
    type: String, 
    enum: ['ACTIVE', 'PENDING_BREAK', 'BROKEN'], 
    default: 'ACTIVE' 
  },
  pendingBreakDeadline: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

// MonthlyConfig Interface & Schema
export interface IMonthlyConfig extends Document {
  groupId: mongoose.Types.ObjectId;
  yearMonth: string;
  trackingType: 'daily' | 'weekly_target';
  daysPerWeekRequired: number;
  revivesRemaining: number;
  createdAt: Date;
}

const MonthlyConfigSchema = new Schema<IMonthlyConfig>({
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
  yearMonth: { type: String, required: true },
  trackingType: { type: String, enum: ['daily', 'weekly_target'], default: 'daily' },
  daysPerWeekRequired: { type: Number, default: 7 },
  revivesRemaining: { type: Number, default: 3, min: 0, max: 3 },
  createdAt: { type: Date, default: Date.now }
});

MonthlyConfigSchema.index({ groupId: 1, yearMonth: 1 }, { unique: true });

// CheckIn Interface & Schema
export interface ICheckIn extends Document {
  userId: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  date: string;
  createdAt: Date;
}

const CheckInSchema = new Schema<ICheckIn>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
  date: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

CheckInSchema.index({ userId: 1, date: 1 }, { unique: true });

// Exports
export const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export const Group: Model<IGroup> = mongoose.models.Group || mongoose.model<IGroup>('Group', GroupSchema);
export const MonthlyConfig: Model<IMonthlyConfig> = mongoose.models.MonthlyConfig || mongoose.model<IMonthlyConfig>('MonthlyConfig', MonthlyConfigSchema);
export const CheckIn: Model<ICheckIn> = mongoose.models.CheckIn || mongoose.model<ICheckIn>('CheckIn', CheckInSchema);
