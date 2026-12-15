import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  Cpu,
  FolderGit2,
  Layers,
  Terminal,
  Zap,
} from 'lucide-react';
import { NooRobot } from '../components/NooRobot';
import { ParticleNetworkCanvas } from '../components/ParticleNetworkCanvas';
import { useNoolan } from '../context/NoolanContext';

interface FeatureCardItem {
  id: string;
  title: string;
  meta: string;
  description: string;
  icon: React.ReactNode;
}

const FEATURES: FeatureCardItem[] = [
  {
    id: 'feat-stream',
    title: 'Server-Side Streaming',
    meta: 'CyberAI · SSE',
    description:
      'Token-by-token responses streamed over Express Server-Sent Events with instant abort and retry controls.',
    icon: <Zap className="w-4 h-4 text-[#00FF9C]" />,
  },
  {
    id: 'feat-noo',
    title: 'Interactive 3D Companion',
    meta: 'Three.js · WebGL PBR',
    description:
      'Meet Noo: a procedural metallic robot that tracks your pointer, types while thinking, and animates as replies stream.',
    icon: <Cpu className="w-4 h-4 text-[#38BDF8]" />,
  },
  {
    id: 'feat-projects',
    title: 'Project Context & Files',
    meta: 'Scoped Memory · Uploads',
    description:
      'Group related sessions inside Projects with custom instructions, uploaded reference files, and shared artifacts.',
    icon: <FolderGit2 className="w-4 h-4 text-[#00FF9C]" />,
  },
  {
    id: 'feat-code',
    title: 'Built-in Code Workspace',
    meta: 'Editor · Terminal · Diff',
    description:
      'Edit project files side by side with a simulated terminal, inline AI refactoring, and line-level diff inspection.',
    icon: <Code2 className="w-4 h-4 text-[#38BDF8]" />,
  },
  {
    id: 'feat-preview',
    title: 'Live Artifact Preview',
    meta: 'HTML · SVG · Snippets',
    description:
      'Inspect generated code blocks and live rendered previews inside a collapsible workspace drawer.',
    icon: <Layers className="w-4 h-4 text-[#00FF9C]" />,
  },
  {
    id: 'feat-palette',
    title: 'Keyboard-First Navigation',
    meta: 'Ctrl+K · Instant Search',
    description:
      'Jump across chats, pinned threads, code artifacts, skills, and workspace views without leaving the keyboard.',
    icon: <Terminal className="w-4 h-4 text-[#38BDF8]" />,
  },
];

export const LandingPage: React.FC = () => {
  const { settings, pulseRobotSuccess } = useNoolan();
  const reducedMotion = settings.appearance.reducedMotion;

  // Refs for zero-re-render 60fps pointer & touch physics
  const pageRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const heroTextRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const magneticRefs = useRef<(HTMLElement | null)[]>([]);

  const pointerRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    normX: 0,
    normY: 0,
    active: false,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isReduced = reducedMotion || mq.matches;
    const onMqChange = () => {
      isReduced = reducedMotion || mq.matches;
    };
    mq.addEventListener('change', onMqChange);

    // Initialize spotlight at center
    pointerRef.current.targetX = window.innerWidth * 0.5;
    pointerRef.current.targetY = window.innerHeight * 0.35;
    pointerRef.current.currentX = pointerRef.current.targetX;
    pointerRef.current.currentY = pointerRef.current.targetY;

    const handleMove = (clientX: number, clientY: number) => {
      pointerRef.current.targetX = clientX;
      pointerRef.current.targetY = clientY;
      pointerRef.current.active = true;
    };

    const onPointerMove = (e: PointerEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    let frameId = 0;
    let isVisible = !document.hidden;
    const onVis = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    const tick = () => {
      if (isVisible) {
        const p = pointerRef.current;
        const lerpFactor = isReduced ? 1 : 0.11;
        p.currentX += (p.targetX - p.currentX) * lerpFactor;
        p.currentY += (p.targetY - p.currentY) * lerpFactor;

        const vw = window.innerWidth || 1440;
        const vh = window.innerHeight || 900;
        p.normX = (p.currentX / vw - 0.5) * 2;
        p.normY = (p.currentY / vh - 0.5) * 2;

        // 1. Spotlight over dot grid
        if (spotlightRef.current) {
          spotlightRef.current.style.background = `radial-gradient(520px circle at ${p.currentX}px ${p.currentY}px, rgba(0, 255, 156, 0.11), rgba(56, 189, 248, 0.04) 40%, transparent 72%)`;
        }

        if (!isReduced) {
          // 2. Hero text & Terminal window parallax in different depths
          if (heroTextRef.current) {
            const tx = -p.normX * 10;
            const ty = -p.normY * 8;
            heroTextRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
          }
          if (terminalRef.current) {
            const tx = p.normX * 14;
            const ty = p.normY * 10;
            terminalRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
          }

          // 3. Feature cards: 3D tilt + cursor border glow
          for (const card of cardRefs.current) {
            if (!card) continue;
            const rect = card.getBoundingClientRect();
            const relX = p.currentX - rect.left;
            const relY = p.currentY - rect.top;
            card.style.setProperty('--mx', `${relX.toFixed(1)}px`);
            card.style.setProperty('--my', `${relY.toFixed(1)}px`);

            const inside =
              p.active &&
              relX >= -40 &&
              relX <= rect.width + 40 &&
              relY >= -40 &&
              relY <= rect.height + 40;

            if (inside) {
              const cx = (relX / rect.width - 0.5) * 2;
              const cy = (relY / rect.height - 0.5) * 2;
              const rotY = Math.max(-7, Math.min(7, cx * 7));
              const rotX = Math.max(-7, Math.min(7, -cy * 7));
              card.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(4px)`;
            } else {
              card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
            }
          }

          // 4. Magnetic buttons pulling slightly toward cursor
          for (const btn of magneticRefs.current) {
            if (!btn) continue;
            const rect = btn.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dx = p.currentX - cx;
            const dy = p.currentY - cy;
            const dist = Math.hypot(dx, dy);
            const pullRadius = 110;
            if (p.active && dist < pullRadius) {
              const strength = (1 - dist / pullRadius) * 0.28;
              const mx = dx * strength;
              const my = dy * strength;
              btn.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0)`;
            } else {
              btn.style.transform = 'translate3d(0px, 0px, 0px)';
            }
          }
        }
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reducedMotion]);

  const registerMagnetic = (index: number) => (el: HTMLElement | null) => {
    magneticRefs.current[index] = el;
  };

  return (
    <div
      ref={pageRef}
      className="relative min-h-screen dot-grid-bg text-[#E5E7EB] overflow-x-hidden"
    >
      {/* 3D Green Particle Network Background */}
      <ParticleNetworkCanvas reducedMotion={reducedMotion} />

      {/* Cursor Green Spotlight over Dot Grid */}
      <div
        ref={spotlightRef}
        className="pointer-events-none fixed inset-0 z-[1] transition-opacity duration-300"
        aria-hidden="true"
      />

      {/* 3-Zone Top Bar */}
      <header className="relative z-20 border-b border-[#1F2937] bg-[#0A0E14]/85">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-mono text-lg font-bold tracking-tight text-[#E5E7EB] whitespace-nowrap shrink-0 hover:text-[#00FF9C] transition-colors"
          >
            Noolan AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-mono text-[#9CA3AF]">
            <a
              href="#capabilities"
              className="hover:text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <Link
              to="/explore"
              className="hover:text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
            >
              Explore
            </Link>
            <Link
              to="/pricing"
              className="hover:text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </Link>
            <Link
              to="/login"
              className="hover:text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              ref={registerMagnetic(0)}
              to="/new"
              className="btn-glow px-4 py-2 text-xs whitespace-nowrap shrink-0 will-change-transform"
            >
              &gt; new_chat
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Hero Text + Magnetic CTAs + Terminal Preview */}
            <div className="lg:col-span-7 space-y-8">
              <div ref={heroTextRef} className="space-y-5 will-change-transform">
                <p className="font-mono text-xs tracking-wide text-[#00FF9C]">
                  Developer AI Terminal · CyberAI Streaming
                </p>

                <h1
                  className="font-mono font-bold tracking-tight text-[#E5E7EB] leading-[1.12]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4.2vw, 3.65rem)',
                    textWrap: 'balance',
                  }}
                >
                  Code, reason, and ship alongside{' '}
                  <span className="text-[#00FF9C]">Noo</span>.
                </h1>

                <p className="text-base sm:text-lg text-[#9CA3AF] max-w-2xl leading-relaxed">
                  Noolan AI pairs low-latency local CyberAI streaming with an interactive
                  3D robot companion, scoped project workspaces, live HTML/code previews, and a
                  focused dark terminal environment.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    ref={registerMagnetic(1)}
                    to="/new"
                    className="btn-glow px-6 py-3 text-sm whitespace-nowrap shrink-0 will-change-transform"
                  >
                    &gt; new_chat
                  </Link>
                  <Link
                    ref={registerMagnetic(2)}
                    to="/code"
                    className="btn-terminal-outline px-5 py-3 text-sm whitespace-nowrap shrink-0 will-change-transform"
                  >
                    &gt; open_code_workspace
                  </Link>
                  <Link
                    ref={registerMagnetic(3)}
                    to="/login"
                    className="px-4 py-3 text-sm font-mono text-[#9CA3AF] hover:text-[#E5E7EB] transition-colors whitespace-nowrap shrink-0 will-change-transform"
                  >
                    Sign in
                  </Link>
                </div>
              </div>

              {/* Interactive Terminal Window with Depth Parallax */}
              <div
                ref={terminalRef}
                className="bg-[#111821] border border-[#1F2937] rounded-[4px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.45)] will-change-transform"
              >
                <div className="px-4 py-2.5 border-b border-[#1F2937] bg-[#0A0E14] flex items-center justify-between">
                  <span className="font-mono text-xs text-[#9CA3AF]">
                    noolan-terminal · sse-stream
                  </span>
                  <span className="font-mono text-xs text-[#38BDF8]">
                    cyberai
                  </span>
                </div>
                <div className="p-4 sm:p-5 font-mono text-xs sm:text-sm space-y-2.5 leading-relaxed">
                  <div className="text-[#9CA3AF]">
                    <span className="text-[#00FF9C]">$</span> noo ask &quot;Stream an Express SSE
                    endpoint with clean abort handling&quot;
                  </div>
                  <div className="text-[#E5E7EB] pl-3 border-l border-[#1F2937] space-y-1">
                    <div>
                      <span className="text-[#38BDF8]">const</span> stream ={' '}
                      <span className="text-[#00FF9C]">await</span> ai.models.generateContentStream(
                      {'{'} model: <span className="text-[#FBBF24]">&apos;cyberai&apos;</span> {'}'}
                      );
                    </div>
                    <div className="text-[#9CA3AF]">
                      req.on(&apos;close&apos;, () =&gt; controller.abort());
                    </div>
                  </div>
                  <div className="text-[#00FF9C] text-xs pt-1">
                    ✓ Stream verified · Move cursor near Noo or click to spin
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Large Interactive 3D Robot "Noo" */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              <div className="relative flex flex-col items-center justify-center p-4">
                <div
                  className="absolute inset-4 rounded-full bg-[#00FF9C]/5 blur-3xl pointer-events-none"
                  aria-hidden="true"
                />
                <NooRobot
                  size="xl"
                  state="idle"
                  waveOnNear={true}
                  reducedMotion={reducedMotion}
                  onClick={pulseRobotSuccess}
                />
                <div className="mt-2 text-center space-y-1">
                  <p className="font-mono text-sm font-semibold text-[#E5E7EB]">
                    Noo · 3D Companion
                  </p>
                  <p className="text-xs text-[#9CA3AF]">
                    Hover close to wave · Click to spin · Tracks your cursor
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid with 3D Tilt & Cursor Border Glow */}
        <section id="capabilities" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#1F2937]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="font-mono text-xs text-[#00FF9C]">01. Core Architecture</p>
              <h2 className="font-mono text-2xl sm:text-3xl font-bold text-[#E5E7EB]">
                Everything built for daily engineering work
              </h2>
            </div>
            <Link
              to="/help"
              className="font-mono text-xs text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
            >
              Read keyboard shortcuts &amp; docs →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat, idx) => (
              <div
                key={feat.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className="group relative rounded-[4px] p-[1px] bg-[#1F2937] transition-transform duration-150 ease-out will-change-transform"
                style={{
                  backgroundImage:
                    'radial-gradient(280px circle at var(--mx, -999px) var(--my, -999px), rgba(0, 255, 156, 0.75), rgba(31, 41, 55, 1) 60%)',
                }}
              >
                <div className="h-full bg-[#111821] rounded-[3px] p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="p-2 rounded-[4px] bg-[#0D2621] border border-[#1F2937]">
                        {feat.icon}
                      </span>
                      <span className="font-mono text-xs text-[#9CA3AF]">
                        {feat.meta}
                      </span>
                    </div>
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-[#9CA3AF] leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Workspace Strip */}
        <section className="max-w-7xl mx-auto px-6 py-16 border-t border-[#1F2937]">
          <div className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-xs text-[#38BDF8]">Ready in seconds</p>
              <h2 className="font-mono text-2xl font-bold text-[#E5E7EB]">
                Launch a streaming session or explore workspace tools
              </h2>
              <p className="text-sm text-[#9CA3AF]">
                Jump straight into a new conversation with Noo, organize files inside Projects,
                or inspect diffs in the Code Workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                ref={registerMagnetic(4)}
                to="/new"
                className="btn-glow px-5 py-2.5 text-xs whitespace-nowrap will-change-transform"
              >
                &gt; new_chat
              </Link>
              <Link
                ref={registerMagnetic(5)}
                to="/projects"
                className="btn-terminal-outline px-4 py-2.5 text-xs whitespace-nowrap will-change-transform"
              >
                &gt; projects
              </Link>
              <Link
                ref={registerMagnetic(6)}
                to="/library"
                className="btn-terminal-outline px-4 py-2.5 text-xs whitespace-nowrap will-change-transform"
              >
                &gt; library
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-[#1F2937] bg-[#0A0E14]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <span className="font-mono">Noolan AI · Dark Developer Terminal</span>
          <div className="flex flex-wrap items-center gap-6 font-mono">
            <Link to="/explore" className="hover:text-[#E5E7EB] transition-colors">
              Explore
            </Link>
            <Link to="/pricing" className="hover:text-[#E5E7EB] transition-colors">
              Pricing
            </Link>
            <Link to="/help" className="hover:text-[#E5E7EB] transition-colors">
              Help
            </Link>
            <Link to="/settings" className="hover:text-[#E5E7EB] transition-colors">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
