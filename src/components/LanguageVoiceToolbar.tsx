import { Volume2 } from 'lucide-react';
import {
  INDIAN_VOICE_PRESETS,
  type SelectedLanguage,
  type VoiceGender,
  type VoiceRate,
} from '../services/indianVoices';

interface LanguageVoiceToolbarProps {
  language: SelectedLanguage;
  gender: VoiceGender;
  rate: VoiceRate;
  onChangeLanguage: (lang: SelectedLanguage) => void;
  onToggleGender: () => void;
  onCycleRate: () => void;
  onTestVoice: () => void;
}

export function LanguageVoiceToolbar({
  language,
  gender,
  rate,
  onChangeLanguage,
  onToggleGender,
  onCycleRate,
  onTestVoice,
}: LanguageVoiceToolbarProps) {
  return (
    <div className="no-drag flex items-center gap-1 bg-zinc-900/90 border border-white/10 rounded-lg px-1.5 py-0.5">
      <select
        value={language}
        onChange={(e) => onChangeLanguage(e.target.value as SelectedLanguage)}
        title="Preferred Language & Neural Voice"
        className="bg-transparent text-[11px] font-medium text-zinc-200 focus:outline-none cursor-pointer pr-1"
      >
        <option value="auto" className="bg-[#111114] text-zinc-100">
          Auto-Detect
        </option>
        {Object.values(INDIAN_VOICE_PRESETS).map((preset) => (
          <option key={preset.key} value={preset.key} className="bg-[#111114] text-zinc-100">
            {preset.label}
          </option>
        ))}
      </select>

      <span className="w-px h-3.5 bg-white/10" />

      <button
        type="button"
        onClick={onToggleGender}
        title={`Voice Gender: ${gender === 'female' ? 'Female' : 'Male'} (Click to switch)`}
        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
          gender === 'female'
            ? 'bg-fuchsia-500/20 text-fuchsia-300'
            : 'bg-cyan-500/20 text-cyan-300'
        }`}
      >
        {gender === 'female' ? 'F' : 'M'}
      </button>

      <button
        type="button"
        onClick={onCycleRate}
        title="Playback Speed (1.0x / 1.1x / 1.15x)"
        className="px-1.5 py-0.5 rounded text-[10px] font-medium text-zinc-300 hover:bg-white/10 transition-colors cursor-pointer tabular-nums"
      >
        {rate.toFixed(rate === 1.15 ? 2 : 1)}x
      </button>

      <button
        type="button"
        onClick={onTestVoice}
        title="Test Voice"
        className="p-1 rounded text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
      >
        <Volume2 className="w-3 h-3" />
      </button>
    </div>
  );
}
