'use client';
import { supabase } from '@/utils/supabase';
import { ArrowRight, Bike, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // BUG HUNTER: Check if user is already logged in and auto-redirect
  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) router.push('/dashboard');
    };
    checkUser();
  }, [router]);

  const handleLogin = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { 
        // Senior Dev Tip: Dynamically get the origin for redirect safety
        redirectTo: `${window.location.origin}/dashboard` 
      }
    });
    if (error) {
      alert("Login Error: " + error.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 font-sans selection:bg-blue-500 selection:text-white">
      {/* Background Decorative Element */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-rose-900/10 rounded-full blur-[120px]"></div>
      </div>

      <div className="w-full max-w-md relative">
        {/* Main Card */}
        <div className="bg-[#0f0f0f] border border-gray-900 p-8 md:p-10 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
          
          {/* Header Section */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-[#151515] border border-gray-800 rounded-2xl mb-6 shadow-inner">
              <Bike className="text-blue-500" size={32} />
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tighter text-white uppercase italic mb-2">
              Showroom<span className="text-blue-500">Pro</span>
            </h1>
            <div className="flex items-center justify-center gap-2">
               <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
               <p className="text-gray-600 text-[10px] font-mono tracking-[0.3em] uppercase">Inventory Management System</p>
            </div>
          </div>

          {/* Action Section */}
          <div className="space-y-4">
            <button 
              onClick={handleLogin}
              disabled={loading}
              className="w-full group flex items-center justify-between bg-white text-black p-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:bg-gray-200 active:scale-95 disabled:opacity-50"
            >
              <div className="flex items-center gap-3">
                <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="G" />
                {loading ? 'Connecting...' : 'Continue with Gmail'}
              </div>
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>

            <p className="text-center text-gray-700 text-[9px] uppercase tracking-widest leading-relaxed">
              Authorized access only. By signing in, you agree to the showroom data security protocols.
            </p>
          </div>

          {/* Footer Features - Hidden on very small screens */}
          <div className="mt-10 pt-8 border-t border-gray-900 grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2 opacity-40">
              <ShieldCheck size={14} className="text-blue-500" />
              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter">Secure Auth</span>
            </div>
            <div className="flex items-center gap-2 opacity-40 justify-end">
              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-tighter">Live Stock sync</span>
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
            </div>
          </div>
        </div>

        {/* Version Badge */}
        <p className="text-center mt-6 text-gray-800 text-[10px] font-mono tracking-widest">
          VERSION 3.5.0 // ENTERPRISE BUILD
        </p>
      </div>
    </div>
  );
}