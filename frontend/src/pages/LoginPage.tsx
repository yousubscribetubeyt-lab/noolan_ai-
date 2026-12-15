import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { NooRobot } from '../components/NooRobot';
import { useNoolan } from '../context/NoolanContext';
import type { RobotState } from '../types/noolan';

export const LoginPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { signInDemo, settings } = useNoolan();

  const initialMode = location.pathname === '/signup' ? 'signup' : 'login';
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localRobotState, setLocalRobotState] = useState<RobotState>('idle');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!email.trim() || !email.includes('@')) {
      setLocalRobotState('error');
      setFeedback({ type: 'error', text: 'Enter a valid developer email address.' });
      setTimeout(() => setLocalRobotState('idle'), 1400);
      return;
    }

    if (mode === 'forgot') {
      setLocalRobotState('success');
      setFeedback({
        type: 'info',
        text: `Demo password reset instructions simulated for ${email.trim()}.`,
      });
      setTimeout(() => setLocalRobotState('idle'), 1400);
      return;
    }

    if (password.trim().length < 4) {
      setLocalRobotState('error');
      setFeedback({ type: 'error', text: 'Password must be at least 4 characters.' });
      setTimeout(() => setLocalRobotState('idle'), 1400);
      return;
    }

    setLocalRobotState('success');
    signInDemo(email, name, 'demo-email');
    setTimeout(() => {
      navigate('/new');
    }, 550);
  };

  const handleGoogleDemo = () => {
    setLocalRobotState('thinking');
    setTimeout(() => {
      setLocalRobotState('success');
      signInDemo('alex.mercer@noolan.dev', 'Alex Mercer', 'demo-google');
      setTimeout(() => navigate('/new'), 500);
    }, 550);
  };

  return (
    <div className="min-h-screen dot-grid-bg text-[#E5E7EB] flex flex-col">
      <header className="h-16 border-b border-[#1F2937] bg-[#0A0E14]/90 px-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-sm text-[#9CA3AF] hover:text-[#00FF9C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Noolan AI</span>
        </Link>
        <span className="font-mono text-xs text-[#FBBF24]">Auth mode · demo</span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Large 3D Noo */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center">
            <NooRobot
              size="lg"
              state={localRobotState}
              reducedMotion={settings.appearance.reducedMotion}
              waveOnNear={true}
            />
            <div className="mt-3 text-center space-y-1 max-w-sm">
              <p className="font-mono text-sm font-semibold text-[#E5E7EB]">
                Noo is ready to authenticate
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Chats, projects, and settings persist in your browser session.
              </p>
            </div>
          </div>

          {/* Right: Auth Panel */}
          <div className="lg:col-span-6">
            <div className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-[#1F2937] pb-4">
                <div>
                  <h1 className="font-mono text-xl font-bold text-[#E5E7EB]">
                    {mode === 'login'
                      ? 'Sign in to Noolan AI'
                      : mode === 'signup'
                      ? 'Create developer account'
                      : 'Reset password'}
                  </h1>
                  <p className="text-xs text-[#9CA3AF] mt-1">
                    Local session auth · Google sign-in marked demo
                  </p>
                </div>
              </div>

              {mode !== 'forgot' && (
                <div className="flex gap-1 p-1 bg-[#0A0E14] border border-[#1F2937] rounded-[4px]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFeedback(null);
                    }}
                    className={`flex-1 py-2 text-xs font-mono rounded-[4px] transition-colors ${
                      mode === 'login'
                        ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                        : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setFeedback(null);
                    }}
                    className={`flex-1 py-2 text-xs font-mono rounded-[4px] transition-colors ${
                      mode === 'signup'
                        ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                        : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                    }`}
                  >
                    Sign up
                  </button>
                </div>
              )}

              {feedback && (
                <div
                  className={`p-3 rounded-[4px] border text-xs flex items-center gap-2 ${
                    feedback.type === 'error'
                      ? 'bg-[#FF4D4D]/10 border-[#FF4D4D]/40 text-[#FF4D4D]'
                      : 'bg-[#0D2621] border-[#00FF9C]/40 text-[#00FF9C]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <label className="block font-mono text-xs text-[#9CA3AF]">
                      Display name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onFocus={() => setLocalRobotState('typing')}
                      onBlur={() => setLocalRobotState('idle')}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3.5 py-2.5 text-sm text-[#E5E7EB] placeholder-[#9CA3AF]/50 focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block font-mono text-xs text-[#9CA3AF]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-3" />
                    <input
                      type="email"
                      value={email}
                      onFocus={() => setLocalRobotState('typing')}
                      onBlur={() => setLocalRobotState('idle')}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="dev@noolan.ai"
                      className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] pl-10 pr-3.5 py-2.5 text-sm text-[#E5E7EB] placeholder-[#9CA3AF]/50 focus:outline-none"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="font-mono text-xs text-[#9CA3AF]">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setFeedback(null);
                        }}
                        className="font-mono text-xs text-[#38BDF8] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-3" />
                      <input
                        type="password"
                        value={password}
                        onFocus={() => setLocalRobotState('typing')}
                        onBlur={() => setLocalRobotState('idle')}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] pl-10 pr-3.5 py-2.5 text-sm text-[#E5E7EB] placeholder-[#9CA3AF]/50 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <button type="submit" className="w-full btn-glow py-2.5 text-xs">
                  {mode === 'login'
                    ? '> authenticate_session'
                    : mode === 'signup'
                    ? '> create_account'
                    : '> send_reset_link'}
                </button>
              </form>

              {mode === 'forgot' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFeedback(null);
                  }}
                  className="w-full btn-terminal-outline py-2 text-xs"
                >
                  Back to Sign in
                </button>
              ) : (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[#1F2937]" />
                    <span className="px-3 font-mono text-[11px] text-[#9CA3AF]">or</span>
                    <div className="flex-grow border-t border-[#1F2937]" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleDemo}
                    className="w-full btn-terminal-outline py-2.5 px-4 text-xs flex items-center justify-between"
                  >
                    <span>Continue with Google</span>
                    <span className="text-[11px] text-[#FBBF24]">demo</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
