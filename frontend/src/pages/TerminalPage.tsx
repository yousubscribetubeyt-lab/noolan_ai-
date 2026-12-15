import React from 'react';
import { SquareTerminal } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { TerminalConsole } from '../components/TerminalConsole';

export const TerminalPage: React.FC = () => (
  <AppShell title="Terminal">
    <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4">
      <div className="flex items-center gap-2 pb-2 text-xs text-gray-400 shrink-0">
        <SquareTerminal className="w-4 h-4 text-[#00FF9C]" />
        <span className="font-mono">local shell · jailed to ~/Desktop/noolan_ai/work</span>
      </div>
      <div className="flex-1 min-h-0 border border-[#1F2937] rounded-[4px] overflow-hidden">
        <TerminalConsole />
      </div>
    </div>
  </AppShell>
);
