import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Play,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useNoolan } from '../context/NoolanContext';

export const ScheduledPage: React.FC = () => {
  const {
    scheduledTasks,
    createScheduledTask,
    toggleScheduledTask,
    runScheduledTaskNow,
    deleteScheduledTask,
  } = useNoolan();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [cadence, setCadence] = useState('Daily · 09:00 UTC');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) return;
    createScheduledTask(name, prompt, cadence);
    setName('');
    setPrompt('');
    setShowForm(false);
  };

  return (
    <AppShell
      title="Scheduled Tasks (demo)"
      headerRight={
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-glow px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>&gt; new_task</span>
        </button>
      }
    >
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-mono text-xl font-bold text-[#E5E7EB]">
                Scheduled Automations
              </h2>
              <span className="font-mono text-xs text-[#FBBF24]">demo</span>
            </div>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Simulate recurring AI prompts and inspect run logs. Runs are simulated locally
              without a background cron daemon.
            </p>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="bg-[#111821] border border-[#00FF9C]/40 rounded-[4px] p-5 space-y-4"
          >
            <h3 className="font-mono text-sm font-semibold text-[#00FF9C]">
              Create scheduled task (demo)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-mono text-xs text-[#9CA3AF]">Task name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Daily PR Summary"
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3 py-2 text-sm text-[#E5E7EB] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-xs text-[#9CA3AF]">Cadence</label>
                <select
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value)}
                  className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] px-3 py-2 font-mono text-xs text-[#E5E7EB] focus:outline-none"
                >
                  <option value="Daily · 09:00 UTC">Daily · 09:00 UTC</option>
                  <option value="Every Monday · 09:00 UTC">Every Monday · 09:00 UTC</option>
                  <option value="Every Friday · 17:00 UTC">Every Friday · 17:00 UTC</option>
                  <option value="Hourly · :00">Hourly · :00</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-xs text-[#9CA3AF]">Prompt payload</label>
              <textarea
                required
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Summarize open security advisories and suggest upgrade PRs..."
                className="w-full bg-[#0A0E14] border border-[#1F2937] focus:border-[#00FF9C] rounded-[4px] p-3 text-xs font-mono text-[#E5E7EB] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn-terminal-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-glow px-4 py-2 text-xs">
                Save task
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4">
          {scheduledTasks.map((task) => (
            <div
              key={task.id}
              className="bg-[#111821] border border-[#1F2937] rounded-[4px] p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <CalendarClock className="w-4 h-4 text-[#38BDF8]" />
                    <h3 className="font-mono text-base font-semibold text-[#E5E7EB]">
                      {task.name}
                    </h3>
                    <span
                      className={`font-mono text-[11px] ${
                        task.enabled ? 'text-[#00FF9C]' : 'text-[#9CA3AF]'
                      }`}
                    >
                      {task.enabled ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-[#9CA3AF]">{task.prompt}</p>
                  <p className="font-mono text-[11px] text-[#9CA3AF]">
                    Cadence: {task.cadence} · Next: {task.nextRunLabel}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => runScheduledTaskNow(task.id)}
                    className="btn-terminal-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 text-[#00FF9C]" />
                    <span>Run demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleScheduledTask(task.id)}
                    className="btn-terminal-outline px-3 py-1.5 text-xs"
                  >
                    {task.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteScheduledTask(task.id)}
                    className="p-2 text-[#9CA3AF] hover:text-[#FF4D4D] border border-[#1F2937] rounded-[4px]"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Run History */}
              <div className="border-t border-[#1F2937] pt-3 space-y-2">
                <div className="font-mono text-[11px] text-[#9CA3AF]">Run history</div>
                {task.runs.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">No runs recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {task.runs.slice(0, 4).map((run) => (
                      <div
                        key={run.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 bg-[#0A0E14] border border-[#1F2937] rounded-[4px] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {run.status === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#00FF9C] shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-[#FF4D4D] shrink-0" />
                          )}
                          <span className="text-[#E5E7EB] truncate">{run.summary}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#9CA3AF] shrink-0 tabular-nums">
                          {run.durationMs}ms ·{' '}
                          {new Date(run.ranAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
