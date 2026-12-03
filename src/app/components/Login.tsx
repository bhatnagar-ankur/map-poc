import { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Activity, Globe } from 'lucide-react';
import { ExaLogo } from './ExaLogo';
import { T } from '../theme';

export function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('alex@exa.com');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) { setError('Enter your email and password to continue.'); return; }
    setError(''); setLoading(true);
    setTimeout(() => { setLoading(false); onLogin(); }, 650);
  };

  return (
    <div className="w-screen h-screen flex overflow-hidden" style={{ background: T.bg }}>
      {/* ── Left brand panel (black) ─────────────────────── */}
      <div className="hidden md:flex flex-col justify-between relative overflow-hidden shrink-0"
        style={{ width: '44%', background: T.ink, padding: '48px 52px' }}>
        {/* subtle decorative network grid */}
        <svg className="absolute inset-0 w-full h-full" style={{ opacity: 0.16 }} preserveAspectRatio="none">
          <defs>
            <pattern id="grid" width="46" height="46" patternUnits="userSpaceOnUse">
              <path d="M46 0H0V46" fill="none" stroke="#ffffff" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
        {/* glow accents */}
        <div className="absolute rounded-full" style={{ width: 360, height: 360, right: -120, top: -80, background: 'radial-gradient(circle, rgba(245,128,69,0.22), transparent 70%)' }} />
        <div className="absolute rounded-full" style={{ width: 320, height: 320, left: -100, bottom: -90, background: 'radial-gradient(circle, rgba(255,255,255,0.10), transparent 70%)' }} />

        <div className="relative z-10">
          <div className="inline-flex items-center justify-center" style={{ height: 56 }}>
            <ExaLogo height={52} />
          </div>
        </div>

        <div className="relative z-10">
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
            style={{ fontSize: 34, fontWeight: 800, color: '#fff', lineHeight: 1.15, letterSpacing: '-0.01em' }}>
            Fibre network<br />capacity, at a glance.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.08 }}
            style={{ fontSize: 14.5, color: 'rgba(255,255,255,0.66)', marginTop: 14, maxWidth: 380, lineHeight: 1.6 }}>
            Explore routes, ducts and sites across the global EXA network — utilisation, services and capacity in one live map.
          </motion.p>

          <div className="flex gap-6 mt-9">
            {[
              { icon: Globe, label: '42 countries' },
              { icon: Activity, label: 'Live utilisation' },
              { icon: ShieldCheck, label: 'Secure access' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon size={16} style={{ color: 'rgba(255,255,255,0.85)' }} />
                <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.7)' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10" style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
          © 2026 EXA Infrastructure
        </div>
      </div>

      {/* ── Right form ───────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="w-full" style={{ maxWidth: 380 }}>
          {/* logo on small screens */}
          <div className="md:hidden mb-8 flex items-center justify-center rounded-xl mx-auto" style={{ width: 110, height: 56, background: T.ink }}>
            <ExaLogo height={40} />
          </div>

          <div style={{ fontSize: 24, fontWeight: 800, color: T.text1, letterSpacing: '-0.01em' }}>Sign in</div>
          <div style={{ fontSize: 13.5, color: T.text2, marginTop: 4 }}>Welcome back. Access your network dashboard.</div>

          <form onSubmit={submit} className="mt-7 space-y-3.5">
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: T.text2 }}>Email</label>
              <div className="flex items-center gap-2 rounded-xl px-3.5 mt-1.5" style={{ background: T.surface, border: `1.5px solid ${T.border}`, height: 46 }}>
                <Mail size={16} style={{ color: T.text3 }} />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@exa.com"
                  className="flex-1 bg-transparent outline-none" style={{ fontSize: 14, color: T.text1 }} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label style={{ fontSize: 12, fontWeight: 600, color: T.text2 }}>Password</label>
                <button type="button" className="hover:underline" style={{ fontSize: 12, color: T.text2 }}>Forgot?</button>
              </div>
              <div className="flex items-center gap-2 rounded-xl px-3.5 mt-1.5" style={{ background: T.surface, border: `1.5px solid ${T.border}`, height: 46 }}>
                <Lock size={16} style={{ color: T.text3 }} />
                <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                  className="flex-1 bg-transparent outline-none" style={{ fontSize: 14, color: T.text1 }} />
                <button type="button" onClick={() => setShowPw(s => !s)}>
                  {showPw ? <EyeOff size={16} style={{ color: T.text3 }} /> : <Eye size={16} style={{ color: T.text3 }} />}
                </button>
              </div>
            </div>

            {error && <div style={{ fontSize: 12, color: T.red }}>{error}</div>}

            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span onClick={() => setRemember(r => !r)} className="flex items-center justify-center rounded"
                  style={{ width: 18, height: 18, background: remember ? T.primary : T.surface, border: `1.5px solid ${remember ? T.primary : '#CBD5E1'}`, transition: 'all .15s' }}>
                  {remember && <svg width="10" height="8" viewBox="0 0 11 9" fill="none"><path d="M1 4L4 7.5L10 1" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </span>
                <span style={{ fontSize: 12.5, color: T.text2 }}>Keep me signed in</span>
              </label>
            </div>

            <button type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-semibold transition-all hover:opacity-90 active:scale-[0.99]"
              style={{ background: T.primary, height: 48, fontSize: 14.5, opacity: loading ? 0.7 : 1, boxShadow: '0 6px 18px rgba(11,11,15,0.25)' }}>
              {loading ? 'Signing in…' : <>Sign in <ArrowRight size={17} /></>}
            </button>
          </form>

          <div className="mt-6 text-center" style={{ fontSize: 13, color: T.text2 }}>
            Don’t have an account? <button className="font-semibold hover:underline" style={{ color: T.text1 }}>Request access</button>
          </div>

          <div className="mt-7 rounded-xl px-3.5 py-2.5" style={{ background: T.surfaceAlt, border: `1px solid ${T.border}` }}>
            <span style={{ fontSize: 11.5, color: T.text3 }}>Demo — enter any password to continue.</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
