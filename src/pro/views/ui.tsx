import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ProPatient } from '../types';
import { ageLabel } from '../clinical';

export type TabId = 'today' | 'patients' | 'agenda' | 'import' | 'settings' | 'patient';
export type Go = (to: { tab: TabId; patientId?: string; consult?: boolean }) => void;

export const PageHead: React.FC<{ title: string; sub?: React.ReactNode; right?: React.ReactNode }> = ({ title, sub, right }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
    <div>
      <h1 className="title text-[30px] sm:text-[36px]">{title}</h1>
      {sub && <p className="text-muted mt-1">{sub}</p>}
    </div>
    {right && <div className="flex flex-wrap gap-2">{right}</div>}
  </div>
);

export const Section: React.FC<{ title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, right, children, className = '' }) => (
  <section className={`card p-4 sm:p-5 ${className}`}>
    <div className="flex items-center justify-between gap-2 mb-3">
      <h2 className="font-bold text-[16px]">{title}</h2>
      {right}
    </div>
    {children}
  </section>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-muted text-[14px] py-3">{children}</p>
);

export const AllergyBanner: React.FC<{ allergies: string[] }> = ({ allergies }) =>
  allergies.length ? (
    <div className="flex items-start gap-2 rounded-xl bg-alert-bg text-alert px-3 py-2 font-semibold" role="note">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-[1px]" aria-hidden />
      <span>Allergies : {allergies.join(', ')}</span>
    </div>
  ) : (
    <div className="rounded-xl bg-surface-2 text-muted px-3 py-2 text-[14px]">Aucune allergie connue déclarée</div>
  );

export const Avatar: React.FC<{ name: string; size?: number }> = ({ name, size = 40 }) => {
  const initials = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  return (
    <span className="inline-flex items-center justify-center rounded-full bg-mint text-brand font-bold shrink-0" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials}
    </span>
  );
};

export const PatientLine: React.FC<{ p: ProPatient; onClick: () => void }> = ({ p, onClick }) => (
  <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-surface-2 text-start cursor-pointer">
    <Avatar name={p.fullName} />
    <span className="flex-1 min-w-0">
      <span className="block font-bold truncate">{p.fullName}</span>
      <span className="block text-muted text-[13px] truncate">
        {p.sex === 'F' ? 'F' : 'H'} · {ageLabel(p.birthDate)}
        {p.chronicConditions.length ? ` · ${p.chronicConditions.join(', ')}` : ''}
      </span>
    </span>
    {p.allergies.length > 0 && <span className="chip bg-alert-bg text-alert">Allergie</span>}
    {p.source === 'tibbi' && <span className="chip bg-mint text-brand">TIBBI</span>}
  </button>
);

export function Field(props: { id: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={props.className}>
      <label className="label" htmlFor={props.id}>{props.label}</label>
      {props.children}
    </div>
  );
}

export function splitList(s: string): string[] {
  return s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
}
