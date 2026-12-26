'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  CheckCircle2,
  Download,
  Film,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  UploadCloud,
  Volume2,
  VolumeX,
  Mic,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import AdminSearchableSelect from './AdminSearchableSelect';
import {
  RemotionVideoComposition,
  type RemotionScene,
  type RemotionVideoSpec,
} from './RemotionVideoComposition';

export type VideoScene = RemotionScene;
export type VideoCanvasSpec = RemotionVideoSpec;

type MusicPreset = 'UPBEAT' | 'LOFI' | 'TECH' | 'OFF';

const FPS = 30;

function getDimensions(ratio: string): { w: number; h: number } {
  if (ratio === '1:1') return { w: 720, h: 720 };
  if (ratio === '16:9') return { w: 1280, h: 720 };
  return { w: 540, h: 960 }; // 9:16 Reels / TikTok / Shorts
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function toSafeImgSrc(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const u = url.trim();
  if (u.startsWith('/') || u.startsWith('data:image/')) return u;
  if (u.startsWith('http://') || u.startsWith('https://')) {
    return API_ENDPOINTS.ADMIN.AI_IMAGE_PROXY(u);
  }
  return null;
}

/**
 * Pure Web Audio API background music + scene transition chime engine (0 external files, 0 credits).
 * Outputs both to speakers (when unmuted) AND to a MediaStreamAudioDestinationNode for WebM recording.
 */
class CanvasAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  ensureInit(volume: number, muted: boolean): MediaStreamTrack | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.streamDest);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.setVolume(volume, muted);
    return this.streamDest?.stream.getAudioTracks()[0] || null;
  }

  setVolume(volume: number, muted: boolean) {
    if (!this.masterGain || !this.ctx) return;
    const target = muted ? 0 : Math.max(0, Math.min(1, volume)) * 0.35;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  playTransitionChime() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  startMusic(preset: MusicPreset, volume: number, muted: boolean) {
    this.stopMusic();
    if (preset === 'OFF') return;
    this.ensureInit(volume, muted);
    if (!this.ctx || !this.masterGain) return;

    const tempoMs = preset === 'UPBEAT' ? 250 : preset === 'TECH' ? 220 : 340;
    const chords: Record<Exclude<MusicPreset, 'OFF'>, number[][]> = {
      UPBEAT: [
        [261.63, 329.63, 392.0],
        [293.66, 369.99, 440.0],
        [329.63, 392.0, 493.88],
        [246.94, 293.66, 392.0],
      ],
      LOFI: [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [261.63, 329.63, 392.0, 493.88],
        [196.0, 246.94, 293.66, 392.0],
      ],
      TECH: [
        [146.83, 220.0, 293.66],
        [174.61, 261.63, 349.23],
        [130.81, 196.0, 261.63],
        [164.81, 246.94, 329.63],
      ],
    };

    const seq = chords[preset];
    this.step = 0;

    this.timer = setInterval(() => {
      if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bar = Math.floor(this.step / 4) % seq.length;
      const beat = this.step % 4;
      const chord = seq[bar];

      if (beat === 0 || (preset !== 'LOFI' && beat === 2)) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(135, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        kg.gain.setValueAtTime(0.42, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kg);
        kg.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      if (beat === 0) {
        for (const freq of chord) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = preset === 'TECH' ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.11, now + 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs * 3.8) / 1000);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + (tempoMs * 4) / 1000);
        }
      }

      const noteFreq = chord[beat % chord.length] * 2;
      const pluck = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      pluck.type = preset === 'LOFI' ? 'sine' : 'triangle';
      pluck.frequency.setValueAtTime(noteFreq, now);
      pg.gain.setValueAtTime(0.001, now);
      pg.gain.linearRampToValueAtTime(0.09, now + 0.015);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      pluck.connect(pg);
      pg.connect(this.masterGain);
      pluck.start(now);
      pluck.stop(now + 0.2);

      this.step++;
    }, tempoMs);
  }

  stopMusic() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  dispose() {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.streamDest = null;
    }
  }
}

export default function VideoCanvasStudio({ spec }: { spec: VideoCanvasSpec }) {
  const playerRef = useRef<PlayerRef | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const audioRef = useRef<CanvasAudioEngine | null>(null);
  const lastSceneIdxRef = useRef<number>(-1);

  const isTutorial = (spec.videoType || '').toUpperCase() === 'TUTORIAL';

  const [ratio, setRatio] = useState<'9:16' | '1:1' | '16:9'>(() => {
    if (spec.aspectRatio === '1:1' || spec.aspectRatio === '16:9' || spec.aspectRatio === '9:16') {
      return spec.aspectRatio;
    }
    return isTutorial ? '16:9' : '9:16';
  });
  const [playing, setPlaying] = useState(true);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  // Audio & Fullscreen controls
  const [musicPreset, setMusicPreset] = useState<MusicPreset>(isTutorial ? 'TECH' : 'UPBEAT');
  const [muted, setMuted] = useState(true); // Browser autoplay policy: 1-click to unmute
  const [volume, setVolume] = useState(0.75);
  const [voiceOver, setVoiceOver] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const scenes: VideoScene[] = useMemo(
    () =>
      Array.isArray(spec.scenes) && spec.scenes.length > 0
        ? spec.scenes
        : [
            {
              badge: isTutorial ? 'BƯỚC 1' : 'HIGHLIGHT',
              headline: spec.title || 'AI Video Studio',
              subtext: 'Rendered directly in browser via Remotion Player — 0 Credit.',
              durationSec: 3.5,
            },
          ],
    [spec, isTutorial]
  );

  const sceneFrameDurations = useMemo(
    () => scenes.map((s) => Math.max(45, Math.min(240, Math.round((s.durationSec || 3.5) * FPS)))),
    [scenes]
  );
  const sceneStartFrames = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const d of sceneFrameDurations) {
      starts.push(acc);
      acc += d;
    }
    return starts;
  }, [sceneFrameDurations]);

  const totalFrames = useMemo(
    () => Math.max(30, sceneFrameDurations.reduce((a, b) => a + b, 0)),
    [sceneFrameDurations]
  );
  const totalMs = Math.round((totalFrames / FPS) * 1000);

  const accent =
    spec.accentColor && /^#[0-9a-fA-F]{6}$/.test(spec.accentColor)
      ? spec.accentColor
      : isTutorial
        ? '#2563EB'
        : '#EA580C';
  const brand = (spec.brandName || 'HeyGoodly').trim();
  const ctaText = (spec.ctaText || (isTutorial ? 'BẮT ĐẦU NGAY →' : 'CHECK VERIFIED DEAL →')).trim();

  const effectiveSpec: RemotionVideoSpec = useMemo(
    () => ({
      ...spec,
      videoType: isTutorial ? 'TUTORIAL' : 'PROMO',
      aspectRatio: ratio,
      accentColor: accent,
      brandName: brand,
      ctaText,
      scenes,
    }),
    [spec, isTutorial, ratio, accent, brand, ctaText, scenes]
  );

  const inputProps = useMemo(() => ({ spec: effectiveSpec }), [effectiveSpec]);

  // Initialize Web Audio engine once
  useEffect(() => {
    audioRef.current = new CanvasAudioEngine();
    return () => {
      audioRef.current?.dispose();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Close expanded modal on Escape
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  // Sync audio playback with playing/muted/preset/volume
  useEffect(() => {
    const engine = audioRef.current;
    if (!engine) return;
    if ((playing || recording) && musicPreset !== 'OFF' && (!muted || recording)) {
      engine.startMusic(musicPreset, volume, recording ? false : muted);
    } else {
      engine.stopMusic();
    }
  }, [playing, recording, musicPreset, muted, volume]);

  useEffect(() => {
    audioRef.current?.setVolume(volume, recording ? false : muted);
  }, [volume, muted, recording]);

  // Preload optional scene images for offscreen WebM export
  useEffect(() => {
    const map = new Map<number, HTMLImageElement>();
    loadedImagesRef.current = map;
    scenes.forEach((sc, idx) => {
      const safe = toSafeImgSrc(sc.imageUrl);
      if (!safe) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        map.set(idx, img);
      };
      img.src = safe;
    });
  }, [scenes]);

  function speakScene(sc: VideoScene) {
    if (!voiceOver || muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const text = `${sc.headline || ''}. ${sc.subtext || ''}`.trim();
      if (!text) return;
      const u = new SpeechSynthesisUtterance(text);
      const isVietnamese =
        /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
      u.lang = isVietnamese ? 'vi-VN' : 'en-US';
      u.rate = 1.05;
      u.volume = Math.max(0.1, Math.min(1, volume));
      window.speechSynthesis.speak(u);
    } catch {}
  }

  // Listen to Remotion Player events to track active scene + trigger chimes & voiceover
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      const f = e.detail.frame;
      let idx = 0;
      for (let i = 0; i < sceneStartFrames.length; i++) {
        if (f >= sceneStartFrames[i]) idx = i;
      }
      if (idx !== lastSceneIdxRef.current) {
        lastSceneIdxRef.current = idx;
        setActiveSceneIdx(idx);
        if (!muted) {
          audioRef.current?.playTransitionChime();
          speakScene(scenes[idx]);
        }
      }
    };

    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('frameupdate', onFrameUpdate);

    return () => {
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('frameupdate', onFrameUpdate);
    };
  }, [sceneStartFrames, scenes, muted, voiceOver, volume, expanded, ratio]);

  function togglePlay() {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }

  function restartVideo() {
    const player = playerRef.current;
    lastSceneIdxRef.current = -1;
    setActiveSceneIdx(0);
    if (player) {
      player.seekTo(0);
      player.play();
      setPlaying(true);
    }
  }

  function jumpToScene(idx: number) {
    const player = playerRef.current;
    if (!player) return;
    const targetFrame = sceneStartFrames[idx] ?? 0;
    lastSceneIdxRef.current = idx;
    setActiveSceneIdx(idx);
    player.seekTo(targetFrame);
    player.play();
    setPlaying(true);
  }

  function toggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (!nextMuted) {
      audioRef.current?.ensureInit(volume, false);
      if (playing && musicPreset !== 'OFF') {
        audioRef.current?.startMusic(musicPreset, volume, false);
      }
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  // Offscreen Canvas renderer used ONLY during .webm export + MinIO upload
  function drawExportFrame(ctx: CanvasRenderingContext2D, tMs: number) {
    const { w, h } = getDimensions(ratio);
    const wrappedT = totalMs > 0 ? tMs % totalMs : 0;

    let acc = 0;
    let sceneIdx = 0;
    let localMs = 0;
    for (let i = 0; i < sceneFrameDurations.length; i++) {
      const durMs = Math.round((sceneFrameDurations[i] / FPS) * 1000);
      if (wrappedT < acc + durMs || i === sceneFrameDurations.length - 1) {
        sceneIdx = i;
        localMs = Math.max(0, wrappedT - acc);
        break;
      }
      acc += durMs;
    }

    if (sceneIdx !== lastSceneIdxRef.current) {
      lastSceneIdxRef.current = sceneIdx;
      audioRef.current?.playTransitionChime();
    }

    const durMs = Math.round((sceneFrameDurations[sceneIdx] / FPS) * 1000) || 3500;
    const p = Math.min(1, localMs / durMs);
    const easeIn = Math.min(1, localMs / 420);
    const easeOut = 1 - Math.pow(1 - easeIn, 3);
    const sc = scenes[sceneIdx];

    // Backdrop
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#090D1A');
    grad.addColorStop(1, isTutorial ? '#1E293B' : '#1E1B4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (isTutorial) {
      // Screen Studio-style macOS browser window for exported TUTORIAL .webm
      const winX = Math.round(w * 0.06);
      const winY = Math.round(h * 0.08);
      const winW = w - winX * 2;
      const winH = Math.round(h * 0.68);

      ctx.save();
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, winH, 18);
      ctx.fill();
      ctx.stroke();

      // macOS Chrome Bar
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, 42, [18, 18, 0, 0]);
      ctx.fill();
      ['#EF4444', '#F59E0B', '#10B981'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(winX + 24 + i * 18, winY + 21, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // URL pill
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(winX + 90, winY + 9, winW - 180, 24, 8);
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 13px Inter, system-ui, sans-serif';
      ctx.fillText(sc.urlBar || `https://${brand.toLowerCase()}.com/admin`, winX + 104, winY + 25);

      // Content area (optional real screenshot or clean UI card)
      const img = loadedImagesRef.current.get(sceneIdx);
      if (img && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(winX + 2, winY + 42, winW - 4, winH - 44, [0, 0, 16, 16]);
        ctx.clip();
        ctx.drawImage(img, winX + 2, winY + 42, winW - 4, winH - 44);
        ctx.restore();
      } else {
        // Stylized action card + target button
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(winX + 36, winY + 78, winW - 72, winH - 116, 14);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 26px Inter, system-ui, sans-serif';
        ctx.fillText(sc.headline || '', winX + 64, winY + 138);

        const btnLabel = sc.clickLabel || 'Tiếp tục →';
        const tx = winX + ((sc.cursorX ?? 68) / 100) * winW;
        const ty = winY + ((sc.cursorY ?? 62) / 100) * winH;
        const clicked = p > 0.55;
        ctx.fillStyle = clicked ? '#10B981' : accent;
        ctx.beginPath();
        ctx.roundRect(tx - 110, ty - 24, 220, 48, 12);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 17px Inter, system-ui, sans-serif';
        const lw = ctx.measureText(btnLabel).width;
        ctx.fillText(btnLabel, tx - lw / 2, ty + 6);

        // Animated cursor glide + click ripple
        const moveP = Math.min(1, p / 0.5);
        const cx = winX + winW * 0.2 + (tx - (winX + winW * 0.2)) * (1 - Math.pow(1 - moveP, 3));
        const cy = winY + winH * 0.8 + (ty - (winY + winH * 0.8)) * (1 - Math.pow(1 - moveP, 3));
        if (clicked) {
          const rp = Math.min(1, (p - 0.55) / 0.3);
          ctx.strokeStyle = `rgba(56,189,248,${1 - rp})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(tx, ty, 12 + rp * 34, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + 26);
        ctx.lineTo(cx + 8, cy + 19);
        ctx.lineTo(cx + 18, cy + 21);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Bottom subtitle bar
      const subY = winY + winH + 20;
      ctx.fillStyle = 'rgba(15,23,42,0.92)';
      ctx.beginPath();
      ctx.roundRect(winX, subY, winW, h - subY - 22, 16);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(winX + 20, subY + 18, 108, 28, 14);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px Inter, system-ui, sans-serif';
      ctx.fillText((sc.badge || `BƯỚC ${sceneIdx + 1}`).toUpperCase(), winX + 34, subY + 37);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 22px Inter, system-ui, sans-serif';
      ctx.fillText(sc.headline || '', winX + 144, subY + 39);

      if (sc.subtext) {
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '500 17px Inter, system-ui, sans-serif';
        const lines = wrapLines(ctx, sc.subtext, winW - 44);
        lines.slice(0, 2).forEach((ln, i) => {
          ctx.fillText(ln, winX + 20, subY + 76 + i * 24);
        });
      }
    } else {
      // PROMO layout for exported .webm
      const img = loadedImagesRef.current.get(sceneIdx);
      if (img && img.naturalWidth > 0) {
        const zoom = 1.04 + p * 0.08;
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.restore();
      }

      const padX = Math.round(w * 0.08);
      const slideY = (1 - easeOut) * 24;
      const centerY = Math.round(h * (ratio === '16:9' ? 0.36 : 0.42)) + slideY;
      ctx.save();
      ctx.globalAlpha = easeOut;
      const badgeText = (sc.badge || `POINT #${sceneIdx + 1}`).toUpperCase();
      ctx.font = '900 14px Inter, system-ui, sans-serif';
      const bw = ctx.measureText(badgeText).width + 28;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(padX, centerY - 56, bw, 30, 15);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, padX + 14, centerY - 36);

      const headlineSize = ratio === '16:9' ? 44 : 38;
      ctx.font = `900 ${headlineSize}px Inter, system-ui, sans-serif`;
      const hLines = wrapLines(ctx, sc.headline || '', w - padX * 2);
      let y = centerY + 12;
      for (const ln of hLines.slice(0, 4)) {
        ctx.fillText(ln, padX, y);
        y += headlineSize * 1.18;
      }

      if (sc.subtext) {
        ctx.font = '500 21px Inter, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(226,232,240,0.92)';
        y += 10;
        for (const ln of wrapLines(ctx, sc.subtext, w - padX * 2).slice(0, 4)) {
          ctx.fillText(ln, padX, y);
          y += 28;
        }
      }
      ctx.restore();

      const btnW = Math.min(w - padX * 2, 420);
      ctx.fillStyle = sceneIdx === scenes.length - 1 ? accent : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect((w - btnW) / 2, h - 98, btnW, 48, 14);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 15px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(ctaText).width;
      ctx.fillText(ctaText, (w - tw) / 2, h - 69);
    }

    // Top progress bar
    const progressRatio = totalMs > 0 ? wrappedT / totalMs : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, Math.round(w * progressRatio), 6);
  }

  async function recordVideoBlob(): Promise<Blob | null> {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    setRecording(true);
    setRecordProgress(0);
    playerRef.current?.pause();
    setPlaying(false);
    lastSceneIdxRef.current = -1;

    const videoStream = canvas.captureStream(FPS);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (musicPreset !== 'OFF' && audioRef.current) {
      const audioTrack = audioRef.current.ensureInit(volume, false);
      if (audioTrack) {
        tracks.push(audioTrack);
        audioRef.current.startMusic(musicPreset, volume, false);
      }
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';
    const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    });

    recorder.start(100);
    const startTs = performance.now();
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const t = now - startTs;
        drawExportFrame(ctx, Math.min(t, totalMs - 1));
        setRecordProgress(Math.min(100, Math.round((t / totalMs) * 100)));
        if (t < totalMs) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });

    recorder.stop();
    const blob = await donePromise;
    setRecording(false);
    playerRef.current?.play();
    setPlaying(true);
    return blob;
  }

  async function handleDownloadWebm() {
    const blob = await recordVideoBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `remotion-${isTutorial ? 'tutorial' : 'promo'}-${ratio.replace(':', 'x')}-${Date.now()}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  async function handleUploadToMinio() {
    setUploading(true);
    try {
      const blob = await recordVideoBlob();
      if (!blob) return;
      const fd = new FormData();
      fd.append('file', blob, `remotion-video-${Date.now()}.webm`);
      fd.append('folder', 'ai-generated');
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_UPLOAD, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url || res.data?.url || null;
      if (url) setUploadedUrl(url);
    } catch {
      // Ignore quietly; user can still download locally
    } finally {
      setUploading(false);
    }
  }

  const { w, h } = getDimensions(ratio);

  const studioCard = (
    <div
      className={
        expanded
          ? 'w-full max-w-6xl mx-auto rounded-2xl overflow-hidden border border-indigo-500/40 bg-slate-950 shadow-2xl flex flex-col max-h-[95vh]'
          : 'rounded-2xl overflow-hidden border border-indigo-200 bg-white shadow-xs my-2.5'
      }
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 text-slate-100 text-[11px]">
        <div className="flex items-center gap-2 font-black min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-white text-[10px] uppercase shrink-0 ${
              isTutorial ? 'bg-blue-600' : 'bg-indigo-600'
            }`}
          >
            {isTutorial ? <MonitorPlay size={11} /> : <Film size={11} />}
            {isTutorial ? 'Remotion Tutorial' : 'Remotion Studio'}
          </span>
          <span className="text-slate-200 truncate max-w-[220px]">{spec.title || 'AI Video'}</span>
          <span className="text-[10px] font-mono text-emerald-400 shrink-0">
            {scenes.length} bước · {(totalMs / 1000).toFixed(0)}s · 30fps
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['16:9', '9:16', '1:1'] as const).map((r) => (
            <button
              key={r}
              type="button"
              disabled={recording}
              onClick={() => setRatio(r)}
              className={`px-2 py-1 rounded-md text-[10px] font-black cursor-pointer ${
                ratio === r
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {r}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Thu nhỏ (Esc)' : 'Mở to toàn màn hình'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 text-[10px] font-black cursor-pointer"
          >
            {expanded ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
            {expanded ? 'Thu nhỏ' : 'Mở to'}
          </button>
          {expanded && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Live Remotion Player Stage */}
      <div
        className={`p-4 bg-slate-950 flex flex-col items-center justify-center gap-3 ${
          expanded ? 'flex-1 overflow-y-auto' : ''
        }`}
      >
        <div
          className="w-full flex items-center justify-center"
          style={{ maxHeight: expanded ? '64vh' : '440px' }}
        >
          <Player
            ref={playerRef}
            component={RemotionVideoComposition}
            inputProps={inputProps}
            durationInFrames={totalFrames}
            compositionWidth={w}
            compositionHeight={h}
            fps={FPS}
            controls
            loop
            autoPlay
            style={{
              width: ratio === '16:9' ? '100%' : 'auto',
              height: ratio === '16:9' ? 'auto' : expanded ? '62vh' : '420px',
              maxWidth: '100%',
              maxHeight: expanded ? '64vh' : '430px',
              aspectRatio: `${w} / ${h}`,
              borderRadius: 12,
              overflow: 'hidden',
              boxShadow: '0 24px 50px rgba(0,0,0,0.55)',
              border: '1px solid rgba(51,65,85,0.8)',
            }}
          />
        </div>

        {/* Hidden offscreen canvas used strictly for client-side .webm recording */}
        <canvas ref={canvasRef} width={w} height={h} className="hidden" />

        {/* Audio Bar (Music + Volume + Voiceover) */}
        <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-200">
          <button
            type="button"
            onClick={toggleMute}
            className={`h-7 px-2.5 rounded-lg font-black inline-flex items-center gap-1 cursor-pointer ${
              muted
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            {muted ? 'Bật tiếng' : 'Đang phát tiếng'}
          </button>

          <div className="flex items-center gap-1.5">
            <Music size={12} className="text-indigo-400 shrink-0" />
            <div className="w-48">
              <AdminSearchableSelect
                value={musicPreset}
                searchable={false}
                onChange={(val) => {
                  const next = val as MusicPreset;
                  setMusicPreset(next);
                  if (next !== 'OFF' && muted) {
                    setMuted(false);
                    audioRef.current?.ensureInit(volume, false);
                  }
                }}
                options={[
                  { value: 'TECH', label: 'Nhạc Hướng dẫn (Tech)' },
                  { value: 'UPBEAT', label: 'Nhạc Quảng cáo (Upbeat)' },
                  { value: 'LOFI', label: 'Nhạc Review êm (Lo-Fi)' },
                  { value: 'OFF', label: 'Tắt nhạc nền' },
                ]}
              />
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              setVolume(v);
              if (v > 0 && muted) setMuted(false);
            }}
            className="w-20 accent-indigo-500 cursor-pointer"
            title={`Âm lượng: ${Math.round(volume * 100)}%`}
          />

          <button
            type="button"
            onClick={() => {
              const next = !voiceOver;
              setVoiceOver(next);
              if (next && muted) setMuted(false);
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className={`h-7 px-2.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${
              voiceOver
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Mic size={12} /> {voiceOver ? 'Giọng đọc: BẬT' : 'Giọng đọc'}
          </button>
        </div>

        {/* Playback & Export Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={recording}
            onClick={togglePlay}
            className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause size={12} /> : <Play size={12} />}
            {playing ? 'Tạm dừng' : 'Phát'}
          </button>
          <button
            type="button"
            disabled={recording}
            onClick={restartVideo}
            className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={12} /> Xem lại
          </button>
          <button
            type="button"
            disabled={recording || uploading}
            onClick={handleDownloadWebm}
            className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download size={12} />
            {recording
              ? `Đang xuất video có tiếng ${recordProgress}%...`
              : 'Xuất Video có tiếng (.webm)'}
          </button>
          <button
            type="button"
            disabled={recording || uploading}
            onClick={handleUploadToMinio}
            className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <UploadCloud size={12} />
            {uploading ? 'Đang lưu...' : 'Lưu vào MinIO'}
          </button>
        </div>

        {uploadedUrl && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-700 text-emerald-300 text-[11px] font-bold">
            <CheckCircle2 size={12} /> Đã lưu MinIO:{' '}
            <a href={uploadedUrl} target="_blank" rel="noreferrer" className="underline">
              Mở video
            </a>
          </div>
        )}
      </div>

      {/* Interactive Storyboard Scene Strip (Click any scene to jump!) */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {scenes.map((sc, i) => {
          const active = i === activeSceneIdx;
          return (
            <button
              key={i}
              type="button"
              onClick={() => jumpToScene(i)}
              className={`text-left p-2.5 rounded-xl border text-[11px] transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300'
                  : 'bg-white border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-black text-indigo-700">
                <span className="inline-flex items-center gap-1">
                  <Sparkles size={10} /> {sc.badge || `${isTutorial ? 'Bước' : 'Cảnh'} ${i + 1}`}
                </span>
                <span className="text-slate-400">{sc.durationSec || 3.5}s</span>
              </div>
              <div className="font-extrabold text-slate-900 line-clamp-1 mt-0.5">{sc.headline}</div>
              {sc.subtext && <div className="text-slate-500 line-clamp-2 mt-0.5">{sc.subtext}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
        {studioCard}
      </div>
    );
  }

  return studioCard;
}
