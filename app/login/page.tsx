'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dumbbell, Loader2 } from 'lucide-react';

interface User {
  _id: string;
  username: string;
  displayName: string;
  avatarType: string;
  avatarValue: string;
}

export default function LoginPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingInId, setSigningInId] = useState<string | null>(null);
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

  const handleSelectUser = async (userId: string) => {
    setSigningInId(userId);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.success) {
        router.push('/dashboard');
        router.refresh();
      } else {
        alert(data.error || 'Login failed');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred during login');
    } finally {
      setSigningInId(null);
    }
  };

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-3xl p-8 shadow-sm flex flex-col items-center">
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
                  onClick={() => handleSelectUser(user._id)}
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
      </div>
    </main>
  );
}
