'use client';
import { supabase } from '@/utils/supabase';
import { ArrowRight, Bike, Loader2, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) router.push('/dashboard');
    };
    checkUser();
  }, [router]);

  const handleLogin = async () => {
    setLoading(true);
    
    // THE PRO FIX: Redirect to the /auth/callback route instead of /dashboard
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { 
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      }
    });

    if (error) {
      alert("Auth Error: " + error.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md relative">
        <div className="bg-[#0f0f0f] border border-gray-900 p-8 md:p-10 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
          
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-[#151515] border border-gray-800 rounded-2xl mb-6 shadow-inner">
              <Bike className="text-blue-500" size={32} />
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tighter text-white uppercase italic mb-2">
              Showroom<span className="text-blue-500">Pro</span>
            </h1>
            <div className="flex items-center justify-center gap-2">
               <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
               <p className="text-gray-600 text-[10px] font-mono tracking-[0.3em] uppercase text-center">Enterprise Grade Inventory</p>
            </div>
          </div>

          <div className="space-y-4">
            <button 
              onClick={handleLogin}
              disabled={loading}
              className="w-full group flex items-center justify-between bg-white text-black p-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:bg-gray-100 active:scale-95 disabled:opacity-70"
            >
              <div className="flex items-center gap-3">
                {loading ? <Loader2 className="animate-spin" size={20} /> : <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="G" />}
                {loading ? 'Authenticating...' : 'Sign in with Google'}
              </div>
              {!loading && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
            </button>

            <p className="text-center text-gray-700 text-[9px] uppercase tracking-widest leading-relaxed px-4">
              Secure multi-tenant environment. Your data is isolated and encrypted.
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-gray-900 grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2 opacity-40">
              <ShieldCheck size={14} className="text-blue-500" />
              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter">V4.4 Stable</span>
            </div>
            <div className="flex items-center gap-2 opacity-40 justify-end">
              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter">Global Cloud</span>
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}