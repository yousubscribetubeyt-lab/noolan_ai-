import React from 'react';
import { Link } from 'react-router-dom';
import { NooRobot } from '../components/NooRobot';
import { useNoolan } from '../context/NoolanContext';

export const NotFoundPage: React.FC = () => {
  const { settings } = useNoolan();

  return (
    <div className="min-h-screen dot-grid-bg text-[#E5E7EB] flex flex-col items-center justify-center px-6 py-12 text-center">
      <NooRobot
        size="lg"
        state="error"
        reducedMotion={settings.appearance.reducedMotion}
      />
      <div className="mt-4 space-y-3 max-w-md">
        <p className="font-mono text-xs text-[#FF4D4D]">404 · Route Not Found</p>
        <h1 className="font-mono text-3xl font-bold text-[#E5E7EB]">
          Signal lost in sector 404
        </h1>
        <p className="text-sm text-[#9CA3AF]">
          Noo checked the local routing table and could not find that path.
        </p>
        <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn-terminal-outline px-4 py-2 text-xs">
            Return home
          </Link>
          <Link to="/new" className="btn-glow px-5 py-2 text-xs">
            &gt; new_chat
          </Link>
        </div>
      </div>
    </div>
  );
};
