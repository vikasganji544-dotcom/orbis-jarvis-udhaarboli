import { useEffect, useRef, useState } from 'react';
import { Lock, Unlock, Maximize2, SlidersHorizontal } from 'lucide-react';

export type OrbState = 'idle' | 'listening' | 'processing' | 'speaking' | 'clarifying';

interface JarvisOrbProps {
  state: OrbState;
  size: 'large' | 'compact';
  isLocked?: boolean;
  volume?: number;
  statusText?: string;
  onToggleListen: () => void;
  onToggleLock?: () => void;
  onExpand?: () => void;
  onOpenVoiceSettings?: () => void;
  onWebDrag?: (dx: number, dy: number) => void;
}

export function JarvisOrb({
  state,
  size,
  isLocked = false,
  volume = 0,
  statusText = '',
  onToggleListen,
  onToggleLock,
  onExpand,
  onOpenVoiceSettings,
  onWebDrag,
}: JarvisOrbProps) {
  const [blinking, setBlinking] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);
  const [eyeOffset, setEyeOffset] = useState({ x: -6, y: 0 });
  const orbRef = useRef<HTMLDivElement | null>(null);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  // Natural blinking
  useEffect(() => {
    const interval = setInterval(() => {
      setBlinking(true);
      const t = setTimeout(() => setBlinking(false), 150);
      return () => clearTimeout(t);
    }, 3600);
    return () => clearInterval(interval);
  }, []);

  // Interactive cursor-tracking eyes
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!orbRef.current) return;
      const rect = orbRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxShift = size === 'compact' ? 8 : 14;
      const factor = Math.min(1, dist / 220);
      setEyeOffset({
        x: (dx / dist) * maxShift * factor,
        y: (dy / dist) * (maxShift * 0.65) * factor,
      });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [size]);

  const handleClick = () => {
    setRippleKey((k) => k + 1);
    onToggleListen();
  };

  // State-driven aura & glass tint
  const auraClasses: Record<OrbState, string> = {
    idle: 'from-violet-500/45 via-fuchsia-500/30 to-cyan-400/45',
    listening: 'from-teal-400/70 via-cyan-400/55 to-indigo-500/60',
    processing: 'from-amber-400/60 via-violet-500/50 to-fuchsia-500/50',
    speaking: 'from-emerald-400/70 via-teal-400/55 to-cyan-400/60',
    clarifying: 'from-amber-500/75 via-orange-500/55 to-rose-500/50',
  };

  const rimClasses: Record<OrbState, string> = {
    idle: 'border-indigo-200/45 shadow-[0_0_38px_rgba(139,92,246,0.38),0_0_64px_rgba(45,212,191,0.22)]',
    listening: 'border-teal-200/75 shadow-[0_0_48px_rgba(45,212,191,0.55),0_0_80px_rgba(99,102,241,0.35)]',
    processing: 'border-amber-200/70 shadow-[0_0_45px_rgba(251,191,36,0.45),0_0_70px_rgba(168,85,247,0.3)]',
    speaking: 'border-emerald-200/80 shadow-[0_0_52px_rgba(52,211,153,0.55),0_0_80px_rgba(34,211,238,0.3)]',
    clarifying: 'border-amber-300/85 shadow-[0_0_50px_rgba(245,158,11,0.6)]',
  };

  const eyeGradient: Record<OrbState, string> = {
    idle: 'from-white via-indigo-100 to-indigo-300/90 shadow-[0_0_12px_rgba(199,210,254,0.65)]',
    listening: 'from-white via-teal-100 to-cyan-300 shadow-[0_0_14px_rgba(94,234,212,0.85)]',
    processing: 'from-white via-amber-100 to-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.8)]',
    speaking: 'from-white via-emerald-100 to-emerald-300 shadow-[0_0_14px_rgba(110,231,183,0.85)]',
    clarifying: 'from-white via-amber-100 to-orange-300 shadow-[0_0_14px_rgba(253,186,116,0.85)]',
  };

  const renderParticles = (compact: boolean) => (
    <div className="absolute inset-0 pointer-events-none">
      <span
        className={`absolute rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.9)] animate-particle-twinkle ${
          compact ? 'w-1 h-1 top-5 right-7' : 'w-1.5 h-1.5 -top-3 right-4'
        }`}
      />
      <span
        className={`absolute rounded-full bg-indigo-300 shadow-[0_0_8px_rgba(165,180,252,0.9)] animate-particle-twinkle [animation-delay:900ms] ${
          compact ? 'w-1 h-1 top-10 left-5' : 'w-1.5 h-1.5 top-8 -left-5'
        }`}
      />
      <span
        className={`absolute rounded-full bg-teal-300 shadow-[0_0_8px_rgba(94,234,212,0.9)] animate-particle-twinkle [animation-delay:1700ms] ${
          compact ? 'w-1 h-1 bottom-12 right-6' : 'w-1.5 h-1.5 -bottom-2 right-7'
        }`}
      />
      <span
        className={`absolute rounded-full bg-purple-300 shadow-[0_0_6px_rgba(216,180,254,0.85)] animate-particle-twinkle [animation-delay:2300ms] ${
          compact ? 'w-0.5 h-0.5 bottom-14 left-6' : 'w-1 h-1 bottom-6 -left-3'
        }`}
      />
    </div>
  );

  if (size === 'compact') {
    const showPill = state !== 'idle' || Boolean(statusText);

    return (
      <div
        ref={orbRef}
        className="relative w-[200px] h-[220px] flex flex-col items-center justify-center bg-transparent select-none"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {renderParticles(true)}

        {/* Top-right hover buttons (stopPropagation so clicks never drag or toggle mic) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-2 right-2 z-20 flex items-center gap-1 px-1.5 py-1 rounded-full bg-zinc-950/90 border border-white/15 backdrop-blur-md shadow-lg transition-opacity duration-150 ${
            hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock?.();
            }}
            title={isLocked ? 'Unlock position' : 'Lock position'}
            className={`p-1 rounded-full transition-colors cursor-pointer ${
              isLocked
                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenVoiceSettings?.();
            }}
            title="Language & Voice Settings"
            className="p-1 rounded-full text-zinc-300 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onExpand?.();
            }}
            title="Expand to Display"
            className="p-1 rounded-full text-zinc-300 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>

        {/* Orb Wrapper (120x120 centered) */}
        <div className="relative flex items-center justify-center">
          {/* Outer iridescent aura */}
          <div
            className={`absolute w-[128px] h-[128px] rounded-full bg-gradient-to-tr ${auraClasses[state]} blur-xl opacity-80 transition-transform duration-75 pointer-events-none`}
            style={{
              transform: `scale(${
                state === 'listening' ? 1 + volume * 0.28 : hovered ? 1.1 : 1
              })`,
            }}
          />

          {/* Click ripple */}
          {rippleKey > 0 && (
            <span
              key={rippleKey}
              className="absolute w-[120px] h-[120px] rounded-full border border-cyan-300/60 animate-orb-ripple pointer-events-none"
            />
          )}

          {/* Smart Click-vs-Drag 120x120 Glass Orb (no -webkit-app-region: drag) */}
          <div
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                active: true,
                startX: e.screenX,
                startY: e.screenY,
                lastX: e.screenX,
                lastY: e.screenY,
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const totalDist = Math.hypot(
                e.screenX - dragRef.current.startX,
                e.screenY - dragRef.current.startY
              );
              if (!dragRef.current.moved && totalDist > 5) {
                dragRef.current.moved = true;
              }
              if (dragRef.current.moved && !isLocked) {
                const dx = e.screenX - dragRef.current.lastX;
                const dy = e.screenY - dragRef.current.lastY;
                if (dx !== 0 || dy !== 0) {
                  if (window.jarvisWindow?.dragMove) {
                    window.jarvisWindow.dragMove(dx, dy);
                  } else {
                    onWebDrag?.(dx, dy);
                  }
                }
              }
              dragRef.current.lastX = e.screenX;
              dragRef.current.lastY = e.screenY;
            }}
            onPointerUp={(e) => {
              if (!dragRef.current.active) return;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              const wasMoved = dragRef.current.moved;
              dragRef.current.active = false;
              if (!wasMoved) {
                handleClick();
              }
            }}
            onPointerCancel={() => {
              dragRef.current.active = false;
            }}
            className={`relative w-[120px] h-[120px] rounded-full border-2 overflow-hidden flex items-center justify-center transition-transform duration-150 ${
              rimClasses[state]
            } ${isLocked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} ${
              hovered ? 'scale-[1.03]' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.22) 0%, rgba(139,92,246,0.22) 28%, rgba(30,27,75,0.86) 68%, rgba(9,9,15,0.96) 100%)',
            }}
          >
            {/* Specular glass highlight */}
            <div className="absolute top-1.5 left-3 w-12 h-6 rounded-full bg-gradient-to-b from-white/30 to-transparent -rotate-25 blur-[1px] pointer-events-none" />
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-transparent via-fuchsia-500/15 to-cyan-400/25 pointer-events-none" />

            {state === 'listening' && (
              <span className="absolute inset-1 rounded-full border border-teal-300/60 animate-ping pointer-events-none" />
            )}
            {state === 'processing' && (
              <span className="absolute inset-1 rounded-full border-2 border-dashed border-amber-300/75 animate-spin pointer-events-none" />
            )}
            {state === 'speaking' && (
              <span className="absolute inset-1 rounded-full border-2 border-emerald-300/70 animate-pulse pointer-events-none" />
            )}

            {/* Cursor-tracking pill eyes */}
            <div
              className="flex items-center gap-3 transition-transform duration-150 ease-out pointer-events-none"
              style={{ transform: `translate(${eyeOffset.x}px, ${eyeOffset.y}px)` }}
            >
              <span
                className={`w-3.5 rounded-full bg-gradient-to-b ${eyeGradient[state]} transition-all duration-150 ${
                  blinking ? 'h-1' : 'h-7'
                }`}
              />
              <span
                className={`w-3.5 rounded-full bg-gradient-to-b ${eyeGradient[state]} transition-all duration-150 ${
                  blinking ? 'h-1' : 'h-7'
                }`}
              />
            </div>

            {isLocked && (
              <span className="absolute bottom-1.5 px-1.5 py-0.5 rounded-full bg-zinc-950/85 border border-amber-400/50 text-[8px] font-semibold text-amber-300 tracking-wider pointer-events-none">
                PINNED
              </span>
            )}
          </div>
        </div>

        {/* Compact translucent status pill below orb */}
        <div
          className={`mt-2.5 max-w-[184px] px-2.5 py-1 rounded-full bg-zinc-950/85 border border-white/15 backdrop-blur-md text-[10px] font-medium text-zinc-200 truncate shadow-md transition-opacity duration-300 pointer-events-none ${
            showPill ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {state === 'listening'
            ? 'Listening...'
            : state === 'processing'
            ? 'Thinking...'
            : statusText || ''}
        </div>
      </div>
    );
  }

  // Large Display Mode Glass Orb
  return (
    <div
      ref={orbRef}
      className="relative flex items-center justify-center animate-orb-float"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {renderParticles(false)}

      <div
        className={`absolute w-52 h-52 rounded-full bg-gradient-to-tr ${auraClasses[state]} blur-2xl opacity-75 transition-transform duration-75 pointer-events-none`}
        style={{
          transform: `scale(${
            state === 'listening' ? 1 + volume * 0.32 : hovered ? 1.1 : 1
          })`,
        }}
      />

      {rippleKey > 0 && (
        <span
          key={rippleKey}
          className="absolute w-44 h-44 rounded-full border border-cyan-300/60 animate-orb-ripple pointer-events-none"
        />
      )}

      <button
        type="button"
        onClick={handleClick}
        aria-label="Toggle voice listening"
        className={`group relative w-44 h-44 rounded-full border-2 overflow-hidden flex items-center justify-center transition-all duration-300 cursor-pointer focus:outline-none ${
          rimClasses[state]
        } ${hovered ? 'scale-[1.04]' : 'scale-100'} active:scale-[0.97]`}
        style={{
          background:
            'radial-gradient(circle at 28% 24%, rgba(255,255,255,0.24) 0%, rgba(139,92,246,0.25) 30%, rgba(24,20,58,0.88) 70%, rgba(8,8,14,0.98) 100%)',
        }}
      >
        <div className="absolute top-2.5 left-5 w-20 h-9 rounded-full bg-gradient-to-b from-white/30 to-transparent -rotate-25 blur-[1px] pointer-events-none" />
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-transparent via-fuchsia-500/15 to-cyan-400/25 pointer-events-none" />

        {state === 'listening' && (
          <>
            <span className="absolute inset-1.5 rounded-full border border-teal-300/65 animate-ping pointer-events-none" />
            <span className="absolute inset-3 rounded-full border border-cyan-300/40 animate-pulse pointer-events-none" />
          </>
        )}
        {state === 'processing' && (
          <span className="absolute inset-1.5 rounded-full border-2 border-dashed border-amber-300/75 animate-spin pointer-events-none" />
        )}
        {state === 'speaking' && (
          <span className="absolute inset-1.5 rounded-full border-2 border-emerald-300/75 animate-pulse pointer-events-none" />
        )}
        {state === 'clarifying' && (
          <span className="absolute inset-1.5 rounded-full border-2 border-amber-400/80 animate-pulse pointer-events-none" />
        )}

        <div
          className="relative z-10 flex items-center gap-5 transition-transform duration-150 ease-out pointer-events-none"
          style={{ transform: `translate(${eyeOffset.x}px, ${eyeOffset.y}px)` }}
        >
          <span
            className={`w-5 rounded-full bg-gradient-to-b ${eyeGradient[state]} transition-all duration-150 ${
              blinking ? 'h-1.5' : 'h-11'
            }`}
          />
          <span
            className={`w-5 rounded-full bg-gradient-to-b ${eyeGradient[state]} transition-all duration-150 ${
              blinking ? 'h-1.5' : 'h-11'
            }`}
          />
        </div>
      </button>
    </div>
  );
}
