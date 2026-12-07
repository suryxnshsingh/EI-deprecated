// Shared building blocks for the subject CO -> PO -> Overall PO flow.
import React from 'react';
import { Check } from 'lucide-react';

export const btn = {
  primary:
    'px-4 py-2 text-white rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-indigo-500 hover:to-violet-500 transition-all duration-300 shadow-md hover:shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed',
  secondary:
    'px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  small:
    'px-3 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-neutral-900 hover:border-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors',
};

export const cell = {
  th: 'border border-neutral-300 dark:border-neutral-700 px-3 py-2 text-gray-700 dark:text-white font-semibold',
  td: 'border border-neutral-300 dark:border-neutral-700 px-3 py-2 dark:text-white',
  rowLabel: 'border border-neutral-300 dark:border-neutral-700 px-3 py-2 font-semibold dark:text-white whitespace-nowrap',
  input:
    'border border-neutral-300 dark:border-neutral-700 rounded px-2 py-1 w-full bg-white dark:bg-neutral-800 dark:text-white',
};

// A titled card. `label` is a short tag such as "A" shown before the title.
export const Section = ({ label, title, description, actions, children }) => (
  <section className="mx-6 mt-6 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 overflow-hidden">
    <header className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-[#F5F5F5] dark:bg-neutral-900">
      <div className="flex items-start gap-3 min-w-0">
        {label && (
          <span className="mt-0.5 shrink-0 inline-flex items-center justify-center h-6 min-w-[1.5rem] px-1.5 rounded-md text-xs font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
            {label}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-semibold dark:text-white">{title}</h2>
          {description && <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <div className="p-5">{children}</div>
  </section>
);

const noticeTone = {
  warn: 'bg-amber-50 dark:bg-amber-900/20 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-200',
  stale: 'bg-orange-50 dark:bg-orange-900/20 border-orange-400 dark:border-orange-700 text-orange-800 dark:text-orange-200',
  ok: 'bg-green-50 dark:bg-green-900/20 border-green-400 dark:border-green-700 text-green-800 dark:text-green-200',
};

export const Notice = ({ tone = 'warn', children }) => (
  <div className={`px-4 py-3 rounded-lg border text-sm ${noticeTone[tone]}`}>{children}</div>
);

// Bottom bar of a step: actions on the left, navigation on the right.
export const StepFooter = ({ children, back, next }) => (
  <div className="mx-6 mt-6 flex flex-wrap items-center justify-between gap-4">
    <div className="flex flex-wrap items-center gap-4">{children}</div>
    <div className="flex flex-wrap items-center gap-3">
      {back && (
        <button className={btn.secondary} onClick={back.onClick}>
          ← {back.label}
        </button>
      )}
      {next && (
        <button className={btn.primary} onClick={next.onClick} disabled={next.disabled}>
          {next.label} →
        </button>
      )}
    </div>
  </div>
);

const stateDot = {
  done: 'bg-green-500 text-white border-green-500',
  warn: 'bg-orange-500 text-white border-orange-500',
  todo: 'bg-white dark:bg-neutral-900 text-slate-500 dark:text-slate-400 border-neutral-300 dark:border-neutral-600',
};

// steps: [{ key, title, status, state: 'done' | 'warn' | 'todo' }]
export const FlowStepper = ({ steps, active, onSelect }) => (
  <nav aria-label="CO to PO steps" className="mx-6 mt-6">
    <ol className="flex flex-col md:flex-row md:items-stretch gap-2 md:gap-0">
      {steps.map((s, i) => {
        const isActive = s.key === active;
        return (
          <li key={s.key} className="flex md:flex-1 items-center min-w-0">
            <button
              onClick={() => onSelect(s.key)}
              aria-current={isActive ? 'step' : undefined}
              className={`flex-1 min-w-0 flex items-center gap-3 text-left px-4 py-3 rounded-xl border transition-colors ${
                isActive
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20 ring-1 ring-violet-500'
                  : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 hover:border-violet-300 dark:hover:border-violet-700'
              }`}
            >
              <span
                className={`shrink-0 inline-flex items-center justify-center h-8 w-8 rounded-full border-2 text-sm font-semibold ${
                  isActive && s.state === 'todo' ? 'border-violet-600 text-violet-700 dark:text-violet-300 bg-white dark:bg-neutral-900' : stateDot[s.state]
                }`}
              >
                {s.state === 'done' ? <Check size={16} strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block text-xs font-medium uppercase tracking-wide ${isActive ? 'text-violet-600 dark:text-violet-300' : 'text-slate-400'}`}>
                  Step {i + 1}
                </span>
                <span className="block font-semibold dark:text-white truncate">{s.title}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{s.status}</span>
              </span>
            </button>
            {i < steps.length - 1 && (
              <span aria-hidden="true" className="hidden md:block w-6 lg:w-10 h-px bg-neutral-300 dark:bg-neutral-700 shrink-0" />
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);
