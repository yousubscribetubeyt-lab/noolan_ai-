import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';
import type { UserProfile } from '../types/noolan';

interface PlanTier {
  id: UserProfile['plan'];
  audience: string;
  monthly: number;
  yearly: number;
  limits: string[];
  featured?: boolean;
}

const PLANS: PlanTier[] = [
  {
    id: 'Free',
    audience: 'For solo exploration',
    monthly: 0,
    yearly: 0,
    limits: [
      '50 streaming messages / day',
      'CyberAI local model (all agents)',
      'Up to 3 local Projects',
      'Interactive 3D Noo companion',
    ],
  },
  {
    id: 'Pro',
    audience: 'For daily builders',
    monthly: 20,
    yearly: 16,
    featured: true,
    limits: [
      'Unlimited standard streaming',
      'Deep Reason thinking mode',
      'Unlimited Projects & knowledge files',
      'Code Workspace with AI diffing',
    ],
  },
  {
    id: 'Max',
    audience: 'For heavy multi-repo workflows',
    monthly: 60,
    yearly: 48,
    limits: [
      '5x higher context & attachment quota',
      'Priority streaming throughput',
      'Scheduled task automations (demo)',
      'Custom persistent memory slots',
    ],
  },
  {
    id: 'Team',
    audience: 'For engineering squads',
    monthly: 35,
    yearly: 28,
    limits: [
      'Per-seat shared prompt libraries',
      'Shared project instructions & connectors',
      'Public & internal snapshot sharing',
      'Centralized usage telemetry',
    ],
  },
];

export const PricingPage: React.FC = () => {
  const { user, updatePlanDemo } = useNoolan();
  const navigate = useNavigate();
  const [annual, setAnnual] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const selectPlan = (plan: UserProfile['plan']) => {
    updatePlanDemo(plan);
    setNotice(`Demo plan switched to ${plan}.`);
  };

  return (
    <AppShell title="Pricing (demo)">
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-[#00FF9C]">Plans &amp; Limits</span>
              <span className="text-[#9CA3AF]">·</span>
              <span className="text-[#FBBF24]">demo checkout</span>
            </div>
            <h2 className="font-mono text-2xl sm:text-3xl font-bold text-[#E5E7EB]">
              Predictable tiers for solo devs and teams
            </h2>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#111821] border border-[#1F2937] rounded-[4px] self-start">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`px-3 py-1.5 font-mono text-xs rounded-[4px] ${
                !annual
                  ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`px-3 py-1.5 font-mono text-xs rounded-[4px] ${
                annual
                  ? 'bg-[#0D2621] text-[#00FF9C] border border-[#00FF9C]/40'
                  : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
              }`}
            >
              Yearly (-20%)
            </button>
          </div>
        </div>

        {notice && (
          <div className="p-3 bg-[#0D2621] border border-[#00FF9C]/40 rounded-[4px] font-mono text-xs text-[#00FF9C] flex items-center justify-between">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => navigate('/new')}
              className="underline"
            >
              Return to chat →
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLANS.map((tier) => {
            const price = annual ? tier.yearly : tier.monthly;
            const isCurrent = user.plan === tier.id;
            return (
              <div
                key={tier.id}
                className={`bg-[#111821] rounded-[4px] p-6 flex flex-col justify-between gap-6 border ${
                  tier.featured ? 'border-[#00FF9C]/60' : 'border-[#1F2937]'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-mono text-lg font-bold text-[#E5E7EB]">
                        {tier.id}
                      </h3>
                      {isCurrent && (
                        <span className="font-mono text-[11px] text-[#00FF9C]">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-1">{tier.audience}</p>
                  </div>

                  <div className="font-mono">
                    <span className="text-3xl font-bold text-[#E5E7EB] tabular-nums">
                      ${price}
                    </span>
                    <span className="text-xs text-[#9CA3AF]">
                      {tier.id === 'Team' ? ' / seat / mo' : ' / mo'}
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-xs text-[#E5E7EB]">
                    {tier.limits.map((lim) => (
                      <li key={lim} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#00FF9C] shrink-0 mt-0.5" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => selectPlan(tier.id)}
                  className={`w-full py-2.5 text-xs ${
                    tier.featured ? 'btn-glow' : 'btn-terminal-outline'
                  }`}
                >
                  {isCurrent ? 'Current plan (demo)' : `Switch to ${tier.id} (demo)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
};
