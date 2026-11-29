import { Sparkles } from 'lucide-react';

export interface DemoUtterance {
  label: string;
  text: string;
}

export const DEMO_UTTERANCES: DemoUtterance[] = [
  {
    label: 'Self-Correction (Hinglish)',
    text: 'Ramesh Verma ke khate mein 240 nahi nahi 260 rupaye likh do, do kilo chini aur ek tel',
  },
  {
    label: 'Colloquial Number',
    text: 'Sunita didi ne dedh sau rupaye jama kar diye',
  },
  {
    label: 'Duplicate Name',
    text: 'Ramesh ne paanch sau diye',
  },
  {
    label: 'Kannada Mix',
    text: 'Lakshmi akka account ge 200 haki',
  },
  {
    label: 'Outlier Guardrail',
    text: 'Suresh bhai ke khate mein 25000 rupaye likh do',
  },
  {
    label: 'Overdue + UPI',
    text: 'Aaj kiska paisa baaki hai?',
  },
];

interface DemoTestBarProps {
  visible: boolean;
  onRunUtterance: (text: string) => void;
}

export function DemoTestBar({ visible, onRunUtterance }: DemoTestBarProps) {
  if (!visible) return null;

  return (
    <div className="no-drag px-4 py-2 bg-[#111114]/95 border-b border-white/10 flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1 text-[11px] font-medium text-indigo-300 uppercase tracking-wider mr-1">
        <Sparkles className="w-3.5 h-3.5" />
        Demo
      </span>
      {DEMO_UTTERANCES.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onRunUtterance(item.text)}
          title={item.text}
          className="px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-900 hover:bg-indigo-500/20 text-zinc-200 hover:text-indigo-200 border border-white/10 hover:border-indigo-400/40 transition-colors cursor-pointer"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
