'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Flame, 
  Calendar, 
  Settings, 
  Heart, 
  Plus, 
  LogOut, 
  CheckCircle2, 
  XCircle,
  HelpCircle,
  TrendingUp,
  Award
} from 'lucide-react';

interface User {
  _id: string;
  username: string;
  displayName: string;
  avatarValue: string;
}

interface Group {
  _id: string;
  name: string;
  currentStreak: number;
  highestStreak: number;
  streakStatus: 'ACTIVE' | 'PENDING_BREAK' | 'BROKEN';
  pendingBreakDeadline: string | null;
}

interface MonthlyConfig {
  _id: string;
  trackingType: 'daily' | 'weekly_target';
  daysPerWeekRequired: number;
  revivesRemaining: number;
  yearMonth: string;
}

interface CheckIn {
  _id: string;
  userId: string;
  date: string;
}

interface DashboardClientProps {
  activeUser: User;
  group: Group;
  members: User[];
  config: MonthlyConfig;
  checkins: CheckIn[];
}

export default function DashboardClient({
  activeUser,
  group: initialGroup,
  members,
  config: initialConfig,
  checkins: initialCheckins
}: DashboardClientProps) {
  const [group, setGroup] = useState<Group>(initialGroup);
  const [config, setConfig] = useState<MonthlyConfig>(initialConfig);
  const [checkins, setCheckins] = useState<CheckIn[]>(initialCheckins);
  const [currentUser, setCurrentUser] = useState<User>(activeUser);
  
  const [isSubmittingCheckin, setIsSubmittingCheckin] = useState(false);
  const [isSubmittingRevive, setIsSubmittingRevive] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  
  const [newTrackingType, setNewTrackingType] = useState<'daily' | 'weekly_target'>(config.trackingType);
  const [newDaysRequired, setNewDaysRequired] = useState<number>(config.daysPerWeekRequired);
  const [tempUsername, setTempUsername] = useState(activeUser.username);
  const [tempDisplayName, setTempDisplayName] = useState(activeUser.displayName);
  const [tempGroupName, setTempGroupName] = useState(group.name);
  const [showPinChange, setShowPinChange] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  
  const router = useRouter();
  
  const partner = members.find(m => m._id !== currentUser._id);
  
  // Get days of the current week (Monday to Sunday)
  const getWeekDays = () => {
    const now = new Date();
    const currentDay = now.getDay();
    const diff = now.getDate() - currentDay + (currentDay === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(now.setDate(diff));
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      days.push(day);
    }
    return days;
  };
  
  const weekDays = getWeekDays();
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Check if a user has checked in on a specific date
  const hasUserCheckedIn = (userId: string, dateStr: string) => {
    return checkins.some(c => c.userId === userId && c.date === dateStr);
  };
  
  const handleLogout = async () => {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    if (res.ok) {
      router.push('/login');
      router.refresh();
    }
  };
  
  const handleCheckin = async () => {
    setIsSubmittingCheckin(true);
    try {
      const res = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: todayStr })
      });
      const data = await res.json();
      if (data.success) {
        setCheckins([...checkins, data.checkin]);
        if (data.group) {
          setGroup(data.group);
        }
      } else {
        alert(data.error || 'Failed to check in');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred');
    } finally {
      setIsSubmittingCheckin(false);
    }
  };
  
  const handleRevive = async () => {
    if (!confirm('Are you sure you want to redeem a manual revive? This restores your active streak.')) {
      return;
    }
    
    setIsSubmittingRevive(true);
    try {
      const res = await fetch('/api/revive', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setGroup(data.group);
        setConfig(data.config);
      } else {
        alert(data.error || 'Failed to redeem revive');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred');
    } finally {
      setIsSubmittingRevive(false);
    }
  };
  
  const handleSaveConfig = async () => {
    setIsSavingConfig(true);
    try {
      const nameChanged = tempUsername !== currentUser.username || tempDisplayName !== currentUser.displayName || tempGroupName !== group.name;
      const pinChanging = showPinChange && newPin !== '';

      // 1. Save User, Group name, or PIN updates
      if (nameChanged || pinChanging) {
        if (pinChanging) {
          if (!/^\d{6}$/.test(newPin)) {
            alert('New PIN must be exactly 6 digits.');
            setIsSavingConfig(false);
            return;
          }
          if (newPin !== confirmNewPin) {
            alert('New PINs do not match.');
            setIsSavingConfig(false);
            return;
          }
          if (!currentPin) {
            alert('Current PIN is required to change PIN.');
            setIsSavingConfig(false);
            return;
          }
        }

        const userRes = await fetch('/api/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: tempUsername,
            displayName: tempDisplayName,
            groupName: tempGroupName,
            currentPin: pinChanging ? currentPin : undefined,
            newPin: pinChanging ? newPin : undefined
          })
        });
        const userData = await userRes.json();
        if (userData.success) {
          setCurrentUser(userData.user);
          if (userData.group) {
            setGroup(userData.group);
          }
          // Reset pin change states
          setCurrentPin('');
          setNewPin('');
          setConfirmNewPin('');
          setShowPinChange(false);
        } else {
          alert(userData.error || 'Failed to update user settings');
          setIsSavingConfig(false);
          return;
        }
      }

      // 2. Save Tracking Type config updates
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingType: newTrackingType,
          daysPerWeekRequired: newDaysRequired
        })
      });
      const data = await res.json();
      if (data.success) {
        setConfig(data.config);
        if (data.group) {
          setGroup(data.group);
        }
        setShowConfigModal(false);
      } else {
        alert(data.error || 'Failed to save configuration');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred');
    } finally {
      setIsSavingConfig(false);
    }
  };
  
  // Format dates for display
  const formatDateLabel = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
  };
  
  const getDayName = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'narrow' });
  };
  
  const getISOString = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const isTodayCheckedIn = hasUserCheckedIn(currentUser._id, todayStr);
  
  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 pb-12">
      {/* Header */}
      <header className="bg-stone-900 text-stone-100 border-b border-stone-800 py-4 px-6 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl filter drop-shadow">🏋️‍♂️</span>
            <div>
              <h1 className="font-bold text-lg tracking-tight leading-none text-white">Gym Streak</h1>
              <p className="text-stone-400 text-xs mt-1">Duo Partnership Dashboard</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-stone-800/80 px-3 py-1.5 rounded-full border border-stone-700">
              <span className="text-lg select-none">{currentUser.avatarValue}</span>
              <span className="text-sm font-medium hidden sm:inline text-stone-200">{currentUser.displayName}</span>
            </div>
            
            <button 
              onClick={handleLogout}
              className="text-stone-400 hover:text-stone-200 p-2 hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>
      
      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Main Side - Status and Check-in */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Status Display Card */}
          <div className={`rounded-3xl p-6 border shadow-sm transition-all duration-300 ${
            group.streakStatus === 'ACTIVE' 
              ? 'bg-white border-stone-200 hover:border-[#34C759]/50 shadow-[#34C759]/5' 
              : group.streakStatus === 'PENDING_BREAK'
                ? 'bg-stone-900 text-white border-yellow-500/30'
                : 'bg-white border-stone-200 grayscale opacity-80'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-300 hover:scale-105 ${
                  group.streakStatus === 'ACTIVE'
                    ? 'bg-[#34C759]/10 text-[#34C759]'
                    : group.streakStatus === 'PENDING_BREAK'
                      ? 'bg-yellow-500/10 text-yellow-500 animate-pulse'
                      : 'bg-stone-200 text-stone-400'
                }`}>
                  <Flame className="w-9 h-9 fill-current" />
                </div>
                
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase font-extrabold tracking-wider px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                      Group: {group.name}
                    </span>
                    <span className={`text-xs uppercase font-bold px-2 py-0.5 rounded ${
                      group.streakStatus === 'ACTIVE'
                        ? 'bg-[#34C759]/10 text-[#34C759]'
                        : group.streakStatus === 'PENDING_BREAK'
                          ? 'bg-yellow-500/20 text-yellow-500'
                          : 'bg-stone-200 text-stone-600'
                    }`}>
                      {group.streakStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <h2 className="text-3xl font-extrabold tracking-tight mt-1">
                    {group.currentStreak} {group.currentStreak === 1 ? 'Week/Day' : 'Weeks/Days'} Streak
                  </h2>
                </div>
              </div>
              
              <div className="flex items-center gap-4 bg-stone-50 border border-stone-200 px-4 py-2.5 rounded-2xl text-stone-700">
                <Award className="w-5 h-5 text-amber-500" />
                <div>
                  <p className="text-[10px] uppercase font-bold text-stone-400 leading-none">Personal Best</p>
                  <p className="font-bold text-lg text-stone-800 leading-none mt-1">{group.highestStreak}</p>
                </div>
              </div>
            </div>
            
            {/* Grace Period Notification / Revive Call to Action */}
            {group.streakStatus === 'PENDING_BREAK' && (
              <div className="mt-6 p-5 bg-stone-800 border border-stone-700 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-yellow-500 font-semibold">
                    <Heart className="w-5 h-5 fill-current animate-bounce" />
                    <span>Streak is about to Break!</span>
                  </div>
                  <p className="text-stone-300 text-sm">
                    A gym partner missed a deadline. You have until{' '}
                    <span className="font-bold text-stone-100">
                      {group.pendingBreakDeadline ? new Date(group.pendingBreakDeadline).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'tonight'}
                    </span>{' '}
                    to redeem a manual revive.
                  </p>
                </div>
                
                <button
                  onClick={handleRevive}
                  disabled={isSubmittingRevive || config.revivesRemaining <= 0}
                  className="px-5 py-2.5 bg-[#E63946] hover:bg-red-600 text-white rounded-xl text-sm font-semibold shadow-md shadow-red-900/30 transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-current" />
                  Redeem Revive ({config.revivesRemaining} left)
                </button>
              </div>
            )}
          </div>
          
          {/* Main User Check-In Action */}
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-stone-500" />
              Daily Gym Log
            </h3>
            
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 p-4 bg-stone-50 border border-stone-200/60 rounded-2xl">
              <div>
                <p className="font-bold text-stone-800 text-base">Did you hit the gym today?</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Logs are validated against the server date: <span className="font-semibold text-stone-700">{todayStr}</span>
                </p>
              </div>
              
              {isTodayCheckedIn ? (
                <div className="flex items-center gap-2 bg-[#34C759]/10 text-[#34C759] border border-[#34C759]/20 px-4 py-2 rounded-xl font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 fill-current" />
                  Logged for Today
                </div>
              ) : (
                <button
                  onClick={handleCheckin}
                  disabled={isSubmittingCheckin}
                  className="px-6 py-3 bg-[#0B1411] hover:bg-stone-850 text-[#34C759] hover:text-[#34C759] font-bold rounded-xl transition-all shadow-md shadow-[#0B1411]/10 flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-5 h-5 stroke-[3px]" />
                  Log Today's Workout
                </button>
              )}
            </div>
          </div>
          
          {/* Partner Compliance Visualization Grid */}
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
            <h3 className="text-lg font-bold text-stone-900 mb-6 flex items-center justify-between">
              <span>Weekly Compliance View</span>
              <span className="text-xs font-normal text-stone-400">Monday - Sunday</span>
            </h3>
            
            <div className="space-y-6">
              {members.map((member) => {
                const isMe = member._id === currentUser._id;
                // Calculate compliance count for current week
                const weekCheckinCount = weekDays.filter(day => {
                  return hasUserCheckedIn(member._id, getISOString(day));
                }).length;
                
                return (
                  <div key={member._id} className="p-4 bg-stone-50 border border-stone-200 rounded-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{member.avatarValue}</span>
                        <div>
                          <span className="font-bold text-stone-800 text-sm">
                            {member.displayName} {isMe && <span className="text-xs font-normal text-stone-400">(You)</span>}
                          </span>
                          <span className="block text-[10px] text-stone-400 leading-none mt-0.5">@{member.username}</span>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <span className="font-bold text-sm text-stone-700">{weekCheckinCount} / 7 days</span>
                        {config.trackingType === 'weekly_target' && (
                          <span className="block text-[10px] text-stone-400">Target: {config.daysPerWeekRequired}</span>
                        )}
                      </div>
                    </div>
                    
                    {/* Visual Day-by-Day Circles */}
                    <div className="grid grid-cols-7 gap-2">
                      {weekDays.map((day, idx) => {
                        const dayISO = getISOString(day);
                        const checked = hasUserCheckedIn(member._id, dayISO);
                        const isDayToday = dayISO === todayStr;
                        
                        return (
                          <div 
                            key={idx}
                            className="flex flex-col items-center gap-1.5"
                          >
                            <span className="text-[10px] font-bold text-stone-400 uppercase">{getDayName(day)}</span>
                            <div 
                              className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                                checked
                                  ? 'bg-[#34C759]/10 border-[#34C759] text-[#34C759]'
                                  : isDayToday
                                    ? 'bg-stone-100 border-stone-300 border-dashed text-stone-400'
                                    : 'bg-white border-stone-200 text-stone-300'
                              }`}
                              title={formatDateLabel(day)}
                            >
                              {checked ? (
                                <CheckCircle2 className="w-5 h-5 fill-current" />
                              ) : (
                                <span className="text-xs font-semibold">{day.getDate()}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
        </div>
        
        {/* Sidebar - Details / Configurations */}
        <div className="lg:col-span-4 space-y-8">
          
          {/* Active Config Overview */}
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-stone-500" />
                Streak Settings
              </h3>
              
              <button 
                onClick={() => {
                  setNewTrackingType(config.trackingType);
                  setNewDaysRequired(config.daysPerWeekRequired);
                  setTempUsername(currentUser.username);
                  setTempDisplayName(currentUser.displayName);
                  setTempGroupName(group.name);
                  setShowPinChange(false);
                  setCurrentPin('');
                  setNewPin('');
                  setConfirmNewPin('');
                  setShowConfigModal(true);
                }}
                className="text-xs font-bold text-stone-500 hover:text-stone-800 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
              >
                Modify
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl">
                <p className="text-xs text-stone-400 font-medium">Validation Model</p>
                <p className="font-bold text-stone-800 mt-1 capitalize">
                  {config.trackingType === 'daily' ? 'Daily Check-in' : 'Weekly Frequency target'}
                </p>
                <p className="text-[10px] text-stone-500 mt-1 leading-normal">
                  {config.trackingType === 'daily' 
                    ? 'Both partners must check in daily before midnight. Missed logs trigger a grace period.' 
                    : `Partners must check in at least ${config.daysPerWeekRequired} days per week (Mon-Sun).`
                  }
                </p>
              </div>

              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-xs text-stone-400 font-medium">Monthly Revives</p>
                  <p className="font-bold text-stone-800 mt-0.5">{config.revivesRemaining} / 3 remaining</p>
                </div>
                <div className="flex gap-1">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Heart 
                      key={i} 
                      className={`w-5 h-5 ${
                        i < config.revivesRemaining 
                          ? 'text-red-500 fill-current' 
                          : 'text-stone-200 fill-none border-stone-300'
                      }`} 
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          
          {/* Streak Rules Explanation */}
          <div className="bg-stone-900 text-stone-100 rounded-3xl p-6 border border-stone-800 shadow-lg">
            <h3 className="text-base font-bold flex items-center gap-2 mb-4 text-white">
              <HelpCircle className="w-4 h-4 text-[#34C759]" />
              Streak Mechanics
            </h3>
            
            <ul className="space-y-3.5 text-xs text-stone-300">
              <li className="flex items-start gap-2.5">
                <span className="text-[#34C759] mt-0.5">⚡</span>
                <span className="leading-relaxed">
                  <strong>Daily Mode:</strong> Both partners must check in every day. Missing a day shifts status to <span className="text-yellow-500 font-medium">Pending Break</span>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-[#34C759] mt-0.5">📅</span>
                <span className="leading-relaxed">
                  <strong>Weekly Mode:</strong> Complete your target frequency by Sunday 23:59:59.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-[#34C759] mt-0.5">❤️</span>
                <span className="leading-relaxed">
                  <strong>Grace Period:</strong> You have 24 hours to redeem a manual revive to prevent a break. Failing to do so resets the streak to 0.
                </span>
              </li>
            </ul>
          </div>
          
        </div>
      </div>
      
      {/* Settings Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
          <div className="bg-white border border-stone-200 rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2 mb-2">
              <Settings className="w-5 h-5 text-stone-600" />
              Configure Settings & Names
            </h3>
            <p className="text-xs text-stone-500 mb-6">
              Adjust names and tracking parameters. Changes apply immediately.
            </p>
            
            <div className="space-y-5">
              {/* Profile & Group Name Inputs */}
              <div className="space-y-3.5 border-b border-stone-100 pb-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Username</label>
                  <input
                    type="text"
                    value={tempUsername}
                    onChange={(e) => setTempUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                    placeholder="e.g. alice"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Your Display Name</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={tempDisplayName}
                    onChange={(e) => setTempDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                    placeholder="e.g. Alice"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-500 uppercase">Group Name</label>
                  <input
                    type="text"
                    value={tempGroupName}
                    onChange={(e) => setTempGroupName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                    placeholder="e.g. Gym Partners Duo"
                  />
                </div>

                {/* Change PIN toggle button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPinChange(!showPinChange)}
                    className="text-xs font-bold text-stone-500 hover:text-stone-800 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    {showPinChange ? '🔑 Cancel PIN Change' : '🔑 Change Profile PIN'}
                  </button>
                </div>

                {/* Collapsible PIN fields */}
                {showPinChange && (
                  <div className="mt-3.5 space-y-3 pt-3.5 border-t border-stone-100 animate-in slide-in-from-top-2 duration-200">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Current 6-Digit PIN</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                        placeholder="******"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">New 6-Digit PIN</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                        placeholder="******"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Confirm New PIN</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={confirmNewPin}
                        onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-xl text-sm focus:outline-none transition-colors"
                        placeholder="******"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Type Switch */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-stone-600 uppercase">Tracking Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setNewTrackingType('daily');
                      setNewDaysRequired(7);
                    }}
                    className={`p-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                      newTrackingType === 'daily'
                        ? 'border-[#0B1411] bg-[#0B1411] text-[#34C759]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    Daily Requirement
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewTrackingType('weekly_target');
                      setNewDaysRequired(3); // Default to 3
                    }}
                    className={`p-3 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                      newTrackingType === 'weekly_target'
                        ? 'border-[#0B1411] bg-[#0B1411] text-[#34C759]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    Weekly Frequency
                  </button>
                </div>
              </div>
              
              {/* Weekly Slider */}
              {newTrackingType === 'weekly_target' && (
                <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                  <div className="flex justify-between text-xs font-bold text-stone-600 uppercase">
                    <span>Days required per week</span>
                    <span className="text-[#34C759] font-extrabold">{newDaysRequired} days</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="7"
                    value={newDaysRequired}
                    onChange={(e) => setNewDaysRequired(parseInt(e.target.value))}
                    className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-[#34C759]"
                  />
                  <div className="flex justify-between text-[10px] text-stone-400">
                    <span>1 Day</span>
                    <span>7 Days</span>
                  </div>
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="flex-1 py-3 border border-stone-200 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={isSavingConfig}
                  className="flex-1 py-3 bg-[#0B1411] text-white hover:bg-stone-850 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                >
                  Save Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
