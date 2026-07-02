import fs from 'fs';
import path from 'path';

// Parse .env.local manually to populate process.env before db import
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envFile = fs.readFileSync(envPath, 'utf8');
  envFile.split('\n').forEach((line) => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || '';
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.substring(1, value.length - 1);
      } else if (value.startsWith("'") && value.endsWith("'")) {
        value = value.substring(1, value.length - 1);
      }
      process.env[key] = value.trim();
    }
  });
}

async function seed() {
  console.log('Connecting to database...');
  const { default: dbConnect } = await import('../lib/db');
  const { Group, User, MonthlyConfig } = await import('../lib/models');

  await dbConnect();

  console.log('Finding or creating default Group...');
  let group = await Group.findOne({ name: 'Gym Partners Duo' });
  if (!group) {
    group = await Group.create({
      name: 'Gym Partners Duo',
      currentStreak: 0,
      highestStreak: 0,
      streakStatus: 'ACTIVE',
      pendingBreakDeadline: null
    });
    console.log(`Created new group: ${group._id}`);
  } else {
    console.log(`Using existing group: ${group._id}`);
  }

  const seedUsers = [
    { username: 'alice', displayName: 'Alice', avatarType: 'preset' as const, avatarValue: '👩‍🚀' },
    { username: 'bob', displayName: 'Bob', avatarType: 'preset' as const, avatarValue: '🥷' },
    { username: 'charlie', displayName: 'Charlie', avatarType: 'preset' as const, avatarValue: '🤖' },
    { username: 'diana', displayName: 'Diana', avatarType: 'preset' as const, avatarValue: '🧜‍♀️' }
  ];

  console.log('Seeding users...');
  for (const u of seedUsers) {
    const existingUser = await User.findOne({ username: u.username });
    if (existingUser) {
      existingUser.displayName = u.displayName;
      existingUser.avatarType = u.avatarType;
      existingUser.avatarValue = u.avatarValue;
      existingUser.groupId = group._id as any;
      await existingUser.save();
      console.log(`Updated user: ${u.username}`);
    } else {
      await User.create({
        ...u,
        groupId: group._id
      });
      console.log(`Created user: ${u.username}`);
    }
  }

  // Create current month config if it doesn't exist
  const now = new Date();
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  console.log(`Seeding MonthlyConfig for ${yearMonth}...`);
  const existingConfig = await MonthlyConfig.findOne({ groupId: group._id, yearMonth });
  if (!existingConfig) {
    await MonthlyConfig.create({
      groupId: group._id,
      yearMonth,
      trackingType: 'daily',
      daysPerWeekRequired: 7,
      revivesRemaining: 3
    });
    console.log(`Created MonthlyConfig for ${yearMonth}`);
  } else {
    console.log(`MonthlyConfig for ${yearMonth} already exists.`);
  }

  console.log('Seeding completed successfully!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
