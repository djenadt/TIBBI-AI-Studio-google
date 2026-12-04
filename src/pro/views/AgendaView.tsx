import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { usePro } from '../store';
import { addDays, formatDateFr, localDate, uid } from '../clinical';
import type { AppointmentStatus } from '../types';
import { STATUS } from './TodayView';
import { Empty, Field, Go, PageHead, Section } from './ui';

export const AgendaView: React.FC<{ go: Go }> = ({ go }) => {
  const { data, addAppointment, setAppointmentStatus, deleteAppointment } = usePro();
  const today = localDate();
  const [day, setDay] = useState(today);
  const [f, setF] = useState({ patientId: '', patientName: '', time: '09:00', motif: '' });
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 3));
  const appts = data.appointments.filter((a) => a.date === day).sort((a, b) => a.time.localeCompare(b.time));
  const countFor = (d: string) => data.appointments.filter((a) => a.date === d).length;
  const taken = new Set(appts.map((a) => a.time));
  const name = f.patientId ? data.patients.find((p) => p.id === f.patientId)?.fullName ?? '' : f.patientName.trim();
  const valid = name.length >= 3 && /^\d{2}:\d{2}$/.test(f.time) && !taken.has(f.time);

  return (
    <div>
      <PageHead title="Agenda" sub={formatDateFr(day)} right={day !== today && <button className="btn btn-ghost" onClick={() => setDay(today)}>Aujourd’hui</button>} />

      <div className="flex items-center gap-2 mb-4">
        <button className="btn btn-ghost !px-3" onClick={() => setDay(addDays(day, -7))} aria-label="Semaine précédente"><ChevronLeft className="w-4 h-4 rtl:rotate-180" aria-hidden /></button>
        <div className="grid grid-cols-7 gap-1 flex-1">
          {week.map((d) => {
            const [y, m, dd] = d.split('-').map(Number);
            const wd = new Date(y, m - 1, dd).toLocaleDateString('fr-DZ', { weekday: 'short' });
            const n = countFor(d);
            return (
              <button key={d} onClick={() => setDay(d)} aria-current={d === day ? 'date' : undefined}
                className={`rounded-xl py-2 text-center cursor-pointer border ${d === day ? 'bg-brand text-brand-ink border-brand' : 'border-line hover:bg-surface-2'}`}>
                <span className="block text-[12px] capitalize">{wd.replace('.', '')}</span>
                <span className="block font-bold text-[18px] num">{dd}</span>
                <span className={`block text-[12px] ${d === day ? '' : 'text-muted'}`}>{n ? `${n} rdv` : '·'}</span>
              </button>
            );
          })}
        </div>
        <button className="btn btn-ghost !px-3" onClick={() => setDay(addDays(day, 7))} aria-label="Semaine suivante"><ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden /></button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start">
        <Section title={`${appts.length} rendez-vous`}>
          {appts.length === 0 && <Empty>Journée libre.</Empty>}
          <ul className="grid gap-2">
            {appts.map((a) => (
              <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-line p-3">
                <span className="title text-[20px] num">{a.time}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {a.patientId ? (
                      <button className="font-bold underline decoration-line underline-offset-4 cursor-pointer" onClick={() => go({ tab: 'patient', patientId: a.patientId })}>{a.patientName}</button>
                    ) : <span className="font-bold">{a.patientName}</span>}
                    <span className={`chip ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
                  </div>
                  <div className="text-muted text-[14px]">{a.motif || '—'}</div>
                  <div className="flex flex-wrap gap-2 mt-2 items-center">
                    <label className="sr-only" htmlFor={`st-${a.id}`}>Statut</label>
                    <select id={`st-${a.id}`} className="field !w-auto !min-h-[36px] !py-1 !text-[14px]" value={a.status} onChange={(e) => setAppointmentStatus(a.id, e.target.value as AppointmentStatus)}>
                      {(Object.keys(STATUS) as AppointmentStatus[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                    </select>
                    <button className="btn btn-ghost !min-h-[36px] !px-3" onClick={() => deleteAppointment(a.id)} aria-label={`Supprimer le rendez-vous de ${a.patientName}`}><Trash2 className="w-4 h-4" aria-hidden /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Ajouter un rendez-vous">
          <form className="grid gap-3" onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            addAppointment({ id: uid('a'), patientId: f.patientId || undefined, patientName: name, date: day, time: f.time, motif: f.motif.trim(), status: 'prevu' });
            setF({ patientId: '', patientName: '', time: f.time, motif: '' });
          }}>
            <Field id="ap-patient" label="Patient">
              <select id="ap-patient" className="field" value={f.patientId} onChange={(e) => setF({ ...f, patientId: e.target.value })}>
                <option value="">Nouveau patient (nom libre)</option>
                {[...data.patients].sort((a, b) => a.fullName.localeCompare(b.fullName)).map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
              </select>
            </Field>
            {!f.patientId && (
              <Field id="ap-name" label="Nom du patient">
                <input id="ap-name" className="field" value={f.patientName} onChange={(e) => setF({ ...f, patientName: e.target.value })} />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Field id="ap-time" label="Heure">
                <input id="ap-time" type="time" step={900} className="field" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
              </Field>
              <Field id="ap-motif" label="Motif">
                <input id="ap-motif" className="field" value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} />
              </Field>
            </div>
            {taken.has(f.time) && <p className="text-warn text-[14px] font-semibold">Créneau {f.time} déjà pris.</p>}
            <button className="btn btn-primary" disabled={!valid}><Plus className="w-4 h-4" aria-hidden /> Ajouter le {formatDateFr(day)}</button>
          </form>
        </Section>
      </div>
    </div>
  );
};
