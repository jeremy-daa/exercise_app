'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dumbbell, Loader2, KeyRound, Lock, UserCheck, ArrowLeft } from 'lucide-react';

interface User {
  _id: string;
  username: string;
  displayName: string;
  avatarType: string;
  avatarValue: string;
}

type Step = 'select_profile' | 'enter_pin' | 'setup_pin';

export default function LoginPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingInId, setSigningInId] = useState<string | null>(null);
  
  const [step, setStep] = useState<Step>('select_profile');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);

  const router = useRouter();

  useEffect(() => {
    async function fetchUsers() {
      try {
        const res = await fetch('/api/auth/users');
        const data = await res.json();
        if (data.success) {
          setUsers(data.users);
        }
      } catch (err) {
        console.error('Failed to load users', err);
      } finally {
        setLoading(false);
      }
    }
    fetchUsers();
  }, []);

  const handleSelectUser = async (user: User) => {
    setSigningInId(user._id);
    setPinError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user._id }),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedUser(user);
        setPin('');
        setConfirmPin('');
        if (data.status === 'pin_required') {
          setStep('enter_pin');
        } else if (data.status === 'pin_setup_required') {
          setStep('setup_pin');
        }
      } else {
        alert(data.error || 'Login check failed');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred');
    } finally {
      setSigningInId(null);
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6 || !/^\d+$/.test(pin)) {
      setPinError('PIN must be exactly 6 digits.');
      return;
    }
    setPinError(null);
    setIsSubmittingPin(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUser?._id, pin }),
      });
      const data = await res.json();
      if (data.success) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setPinError(data.error || 'Incorrect PIN. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setPinError('Failed to verify PIN. Please try again.');
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6 || !/^\d+$/.test(pin)) {
      setPinError('PIN must be exactly 6 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setPinError('PINs do not match.');
      return;
    }
    setPinError(null);
    setIsSubmittingPin(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUser?._id, pin }),
      });
      const data = await res.json();
      if (data.success) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setPinError(data.error || 'Failed to setup PIN.');
      }
    } catch (err) {
      console.error(err);
      setPinError('An error occurred during PIN setup.');
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleBack = () => {
    setStep('select_profile');
    setSelectedUser(null);
    setPin('');
    setConfirmPin('');
    setPinError(null);
  };

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-3xl p-8 shadow-sm flex flex-col items-center">
        
        {step === 'select_profile' ? (
          <>
            <div className="w-16 h-16 bg-[#0B1411] rounded-2xl flex items-center justify-center mb-6 shadow-md shadow-[#34C759]/20">
              <Dumbbell className="w-8 h-8 text-[#34C759]" />
            </div>
            
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">Gym Streak</h1>
            <p className="text-sm text-stone-500 mt-1 text-center">
              Select your profile to access the partner dashboard
            </p>

            <div className="w-full mt-8">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-stone-400 animate-spin" />
                  <p className="text-xs text-stone-400 mt-2">Loading profiles...</p>
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-8 text-stone-500">
                  <p>No profiles found.</p>
                  <p className="text-xs text-stone-400 mt-2">
                    Make sure to seed your database first. Run:
                  </p>
                  <code className="bg-stone-100 px-2 py-1 rounded font-mono text-xs text-stone-600 block mt-2">
                    npm run seed
                  </code>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {users.map((user) => (
                    <button
                      key={user._id}
                      disabled={signingInId !== null}
                      onClick={() => handleSelectUser(user)}
                      className="group relative flex flex-col items-center p-5 bg-stone-50 hover:bg-stone-100 border border-stone-200 hover:border-stone-300 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 text-center cursor-pointer"
                    >
                      {signingInId === user._id ? (
                        <div className="w-16 h-16 rounded-full bg-stone-200 flex items-center justify-center mb-3">
                          <Loader2 className="w-8 h-8 text-[#34C759] animate-spin" />
                        </div>
                      ) : (
                        <span className="text-4xl mb-3 select-none filter drop-shadow-sm group-hover:scale-110 transition-transform duration-200">
                          {user.avatarValue}
                        </span>
                      )}
                      <span className="font-semibold text-stone-800 text-sm block">
                        {user.displayName}
                      </span>
                      <span className="text-xs text-stone-400 block mt-0.5">
                        @{user.username}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : step === 'enter_pin' ? (
          <form onSubmit={handleVerifyPin} className="w-full flex flex-col items-center">
            <button
              type="button"
              onClick={handleBack}
              className="self-start flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-800 mb-6 bg-stone-50 hover:bg-stone-100 border border-stone-200/80 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Go Back
            </button>

            <span className="text-5xl mb-4 select-none filter drop-shadow">{selectedUser?.avatarValue}</span>
            <h1 className="text-xl font-bold text-stone-900">Welcome Back, {selectedUser?.displayName}!</h1>
            <p className="text-xs text-stone-400 mt-1 mb-8 text-center flex items-center justify-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-stone-400" />
              This profile is locked. Enter your 6-digit PIN.
            </p>

            <div className="space-y-4 w-full flex flex-col items-center">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '');
                  setPin(val);
                }}
                autoFocus
                placeholder="******"
                className="w-48 text-center tracking-[1.2em] font-mono text-2xl px-4 py-3 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-2xl focus:outline-none transition-colors"
              />

              {pinError && (
                <p className="text-xs font-bold text-[#E63946] mt-2 text-center">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                disabled={pin.length !== 6 || isSubmittingPin}
                className="w-full mt-6 py-3.5 bg-[#0B1411] text-[#34C759] disabled:text-[#34C759]/50 disabled:bg-[#0B1411]/80 hover:bg-stone-850 font-bold rounded-2xl transition-all shadow-md shadow-[#0B1411]/10 flex items-center justify-center gap-2 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmittingPin ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <KeyRound className="w-4 h-4 stroke-[2.5px]" />
                    Unlock Profile
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSetupPin} className="w-full flex flex-col items-center">
            <button
              type="button"
              onClick={handleBack}
              className="self-start flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-800 mb-6 bg-stone-50 hover:bg-stone-100 border border-stone-200/80 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Go Back
            </button>

            <span className="text-5xl mb-4 select-none filter drop-shadow">{selectedUser?.avatarValue}</span>
            <h1 className="text-xl font-bold text-stone-900">Secure Your Profile</h1>
            <p className="text-xs text-stone-400 mt-1 mb-8 text-center flex items-center justify-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-stone-400" />
              Create a 6-digit PIN to lock your gym partner profile.
            </p>

            <div className="space-y-4 w-full flex flex-col items-center">
              <div className="w-full space-y-1.5 text-left">
                <label className="text-[10px] font-extrabold text-stone-500 uppercase tracking-wider block text-left">Choose 6-Digit PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setPin(val);
                  }}
                  autoFocus
                  placeholder="******"
                  className="w-full text-center tracking-[1.2em] font-mono text-xl px-4 py-3 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-2xl focus:outline-none transition-colors"
                />
              </div>

              <div className="w-full space-y-1.5 text-left">
                <label className="text-[10px] font-extrabold text-stone-500 uppercase tracking-wider block text-left">Confirm PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setConfirmPin(val);
                  }}
                  placeholder="******"
                  className="w-full text-center tracking-[1.2em] font-mono text-xl px-4 py-3 bg-stone-50 border border-stone-200 focus:border-[#34C759] focus:bg-white rounded-2xl focus:outline-none transition-colors"
                />
              </div>

              {pinError && (
                <p className="text-xs font-bold text-[#E63946] mt-2 text-center">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                disabled={pin.length !== 6 || confirmPin.length !== 6 || isSubmittingPin}
                className="w-full mt-6 py-3.5 bg-[#0B1411] text-[#34C759] disabled:text-[#34C759]/50 disabled:bg-[#0B1411]/80 hover:bg-stone-850 font-bold rounded-2xl transition-all shadow-md shadow-[#0B1411]/10 flex items-center justify-center gap-2 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmittingPin ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Setup PIN & Login
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
