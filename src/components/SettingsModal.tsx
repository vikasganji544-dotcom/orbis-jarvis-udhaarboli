import { useEffect, useState } from 'react';
import { X, RotateCcw, Download, Volume2, Mic } from 'lucide-react';
import type { BrainSettings } from '../services/llmBrain';
import type { VoiceOutputSettings } from '../services/voiceOutput';
import {
  INDIAN_VOICE_PRESETS,
  type SelectedLanguage,
  type VoiceGender,
  type VoiceRate,
} from '../services/indianVoices';

export type GeminiVoiceModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export interface AppSettings {
  brain: BrainSettings;
  voiceOut: VoiceOutputSettings;
  voiceLang: 'en-IN' | 'hi-IN';
  selectedLanguage: SelectedLanguage;
  voiceGender: VoiceGender;
  voiceRate: VoiceRate;
  geminiVoiceModel: GeminiVoiceModel;
  micDeviceId: string;
  useWisprFlow: boolean;
  wisprFlowApiKey: string;
}

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
  onTestVoice: () => void;
  onResetDemoData: () => void;
  onExportSnapshot: () => void;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
  onTestVoice,
  onResetDemoData,
  onExportSnapshot,
}: SettingsModalProps) {
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);

  useEffect(() => {
    if (!open || typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setMicDevices(devices.filter((d) => d.kind === 'audioinput'));
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const updateBrain = (patch: Partial<BrainSettings>) => {
    onSave({ ...settings, brain: { ...settings.brain, ...patch } });
  };

  const updateVoiceOut = (patch: Partial<VoiceOutputSettings>) => {
    onSave({ ...settings, voiceOut: { ...settings.voiceOut, ...patch } });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111114] border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-sm font-semibold text-zinc-100">UdhaarBoli Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto text-xs">
          {/* Indian Neural Voice Settings */}
          <div className="p-3.5 rounded-xl bg-[#09090B] border border-indigo-500/25 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-indigo-300">Indian Neural Voice (Edge TTS)</span>
              <button
                type="button"
                onClick={onTestVoice}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-medium cursor-pointer"
              >
                <Volume2 className="w-3 h-3" />
                Test Voice
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-zinc-400 mb-1">Language</label>
                <select
                  value={settings.selectedLanguage}
                  onChange={(e) =>
                    onSave({ ...settings, selectedLanguage: e.target.value as SelectedLanguage })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                >
                  <option value="auto">Auto-Detect</option>
                  {Object.values(INDIAN_VOICE_PRESETS).map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Voice</label>
                <select
                  value={settings.voiceGender}
                  onChange={(e) =>
                    onSave({ ...settings, voiceGender: e.target.value as VoiceGender })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Speed</label>
                <select
                  value={settings.voiceRate}
                  onChange={(e) =>
                    onSave({ ...settings, voiceRate: Number(e.target.value) as VoiceRate })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                >
                  <option value={1.0}>1.0x</option>
                  <option value={1.1}>1.1x (Snappy)</option>
                  <option value={1.15}>1.15x (Fast)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Native Gemini Voice & Mic Selector */}
          <div className="p-3.5 rounded-xl bg-[#09090B] border border-emerald-500/25 space-y-3">
            <div className="font-semibold text-emerald-300">Gemini Native Voice & Microphone</div>
            <div>
              <label className="flex items-center gap-1.5 text-zinc-400 mb-1">
                <Mic className="w-3 h-3" />
                Microphone Device
              </label>
              <select
                value={settings.micDeviceId}
                onChange={(e) => onSave({ ...settings, micDeviceId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-emerald-400"
              >
                <option value="">System Default Microphone</option>
                {micDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">Gemini Voice Model</label>
                <select
                  value={settings.geminiVoiceModel}
                  onChange={(e) =>
                    onSave({ ...settings, geminiVoiceModel: e.target.value as GeminiVoiceModel })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-emerald-400"
                >
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen (Recommended)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Gemini API Key Override</label>
                <input
                  type="password"
                  placeholder="Uses .env GEMINI_API_KEY if blank"
                  value={settings.brain.geminiApiKey}
                  onChange={(e) => updateBrain({ geminiApiKey: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#111114] border border-white/10 text-zinc-100 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>
          </div>

          {/* Text Brain Mode */}
          <div className="space-y-2">
            <label className="block font-medium text-zinc-300">Text Command Brain Mode</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateBrain({ mode: 'ollama' })}
                className={`py-2 px-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  settings.brain.mode === 'ollama'
                    ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                    : 'bg-[#09090B] border-white/10 text-zinc-400'
                }`}
              >
                <div className="font-semibold">Local Ollama (Default)</div>
                <div className="text-[11px] opacity-80">Private, offline-first</div>
              </button>
              <button
                type="button"
                onClick={() => updateBrain({ mode: 'gemini' })}
                className={`py-2 px-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  settings.brain.mode === 'gemini'
                    ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                    : 'bg-[#09090B] border-white/10 text-zinc-400'
                }`}
              >
                <div className="font-semibold">Hybrid Gemini API</div>
                <div className="text-[11px] opacity-80">Cloud Flash model</div>
              </button>
            </div>
          </div>

          {settings.brain.mode === 'ollama' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 mb-1">Ollama URL</label>
                <input
                  type="text"
                  value={settings.brain.ollamaUrl}
                  onChange={(e) => updateBrain({ ollamaUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Ollama Model</label>
                <select
                  value={settings.brain.ollamaModel}
                  onChange={(e) => updateBrain({ ollamaModel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                >
                  <option value="qwen2.5:3b">qwen2.5:3b</option>
                  <option value="qwen3.5:9b">qwen3.5:9b</option>
                  <option value="gemma4:12b">gemma4:12b</option>
                </select>
              </div>
            </div>
          )}

          {/* Optional Wispr Flow STT Toggle */}
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-zinc-300 font-medium">Use Wispr Flow STT (Optional)</label>
              <input
                type="checkbox"
                checked={settings.useWisprFlow}
                onChange={(e) => onSave({ ...settings, useWisprFlow: e.target.checked })}
                className="accent-indigo-500 w-4 h-4 cursor-pointer"
              />
            </div>
            {settings.useWisprFlow && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Wispr Flow API Key</label>
                  <input
                    type="password"
                    placeholder="wf_..."
                    value={settings.wisprFlowApiKey}
                    onChange={(e) => onSave({ ...settings, wisprFlowApiKey: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Recognition Lang</label>
                  <select
                    value={settings.voiceLang}
                    onChange={(e) =>
                      onSave({ ...settings, voiceLang: e.target.value as 'en-IN' | 'hi-IN' })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-zinc-100 focus:outline-none focus:border-indigo-400"
                  >
                    <option value="en-IN">English (India) — en-IN</option>
                    <option value="hi-IN">Hindi (India) — hi-IN</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <label className="text-zinc-300">Mute Voice Replies</label>
            <input
              type="checkbox"
              checked={Boolean(settings.voiceOut.muted)}
              onChange={(e) => updateVoiceOut({ muted: e.target.checked })}
              className="accent-indigo-500 w-4 h-4 cursor-pointer"
            />
          </div>

          {/* Data Management */}
          <div className="flex items-center gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onExportSnapshot}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10 font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Ledger JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                onClose();
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
