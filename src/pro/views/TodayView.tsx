import React from 'react';
import { Clock, FilePlus2, UserRound } from 'lucide-react';
import { usePro } from '../store';
import { formatDateFr, localDate } from '../clinical';
import type { AppointmentStatus } from '../types';
import { Empty, Go, PageHead, Section } from './ui';

export const STATUS: Record<AppointmentStatus, { label: string; cls: string }> = {
  prevu: { label: 'Prévu', cls: 'bg-surface-2 text-muted' },
  arrive: { label: 'En salle d’attente', cls: 'bg-warn-bg text-warn' },
  vu: { label: 'Vu', cls: 'bg-mint text-brand' },
  absent: { label: 'Absent', cls: 'bg-alert-bg text-alert' },
};

export const TodayView: React.FC<{ go: Go }> = ({ go }) => {
  const { data, setAppointmentStatus } = usePro();
  const today = localDate();
  const appts = data.appointments.filter((a) => a.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const counts = {
    total: appts.length,
    waiting: appts.filter((a) => a.status === 'arrive').length,
    seen: appts.filter((a) => a.status === 'vu').length,
  };
  const recalls = data.consultations
    .filter((c) => c.nextVisit && c.nextVisit <= today)
    .filter((c) => !data.consultations.some((o) => o.patientId === c.patientId && o.date > c.date))
    .map((c) => ({ c, p: data.patients.find((p) => p.id === c.patientId) }))
    .filter((x) => x.p);
  const next = appts.find((a) => a.status === 'arrive') ?? appts.find((a) => a.status === 'prevu');
  const nowHM = new Date().toTimeString().slice(0, 5);

  return (
    <div>
      <PageHead
        title={`Bonjour Dr ${data.doctor.fullName.split(' ').slice(-1)[0]}`}
        sub={`${formatDateFr(today)} · ${counts.total} rendez-vous, ${counts.waiting} en salle d’attente, ${counts.seen} vus`}
        right={
          <button className="btn btn-primary" onClick={() => go({ tab: 'import' })}>
            <FilePlus2 className="w-4 h-4" aria-hidden /> Recevoir un dossier TIBBI
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Section title="Journée" right={<span className="text-muted text-[13px] num">Il est {nowHM}</span>}>
          {appts.length === 0 && <Empty>Aucun rendez-vous aujourd’hui.</Empty>}
          <ol className="relative">
            {appts.map((a, i) => {
              const patient = data.patients.find((p) => p.id === a.patientId);
              const isNext = next?.id === a.id;
              return (
                <li key={a.id} className="grid grid-cols-[56px_18px_minmax(0,1fr)] gap-x-2">
                  <span className={`num pt-3 font-bold ${a.time < nowHM && a.status === 'prevu' ? 'text-alert' : ''}`}>{a.time}</span>
                  <span className="relative flex justify-center">
                    <span className={`absolute top-0 bottom-0 w-[2px] ${i === appts.length - 1 ? 'h-5' : ''} bg-line`} />
                    <span className={`relative mt-[18px] w-3 h-3 rounded-full border-2 ${a.status === 'vu' ? 'bg-brand border-brand' : isNext ? 'bg-warn border-warn' : 'bg-bg border-line'}`} />
                  </span>
                  <div className={`my-1 rounded-xl px-3 py-2 ${isNext ? 'bg-mint' : ''}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{a.patientName}</span>
                      <span className={`chip ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
                      {patient && patient.allergies.length > 0 && <span className="chip bg-alert-bg text-alert">Allergie</span>}
                    </div>
                    <div className="text-muted text-[14px]">{a.motif}</div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {a.status === 'prevu' && (
                        <button className="btn btn-ghost !min-h-[36px] !px-3" onClick={() => setAppointmentStatus(a.id, 'arrive')}>Arrivé</button>
                      )}
                      {patient && a.status !== 'vu' && (
                        <button
                          className="btn btn-primary !min-h-[36px] !px-3"
                          onClick={() => {
                            setAppointmentStatus(a.id, 'arrive');
                            go({ tab: 'patient', patientId: patient.id, consult: true });
                          }}
                        >
                          Consulter
                        </button>
                      )}
                      {patient && (
                        <button className="btn btn-ghost !min-h-[36px] !px-3" onClick={() => go({ tab: 'patient', patientId: patient.id })}>
                          <UserRound className="w-4 h-4" aria-hidden /> Dossier
                        </button>
                      )}
                      {!patient && a.status !== 'vu' && (
                        <button className="btn btn-ghost !min-h-[36px] !px-3" onClick={() => go({ tab: 'patients' })}>Créer la fiche</button>
                      )}
                      {a.status === 'prevu' && (
                        <button className="btn btn-ghost !min-h-[36px] !px-3 text-muted" onClick={() => setAppointmentStatus(a.id, 'absent')}>Absent</button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>

        <div className="grid gap-4 content-start">
          <Section title="Patients à rappeler" right={<Clock className="w-4 h-4 text-muted" aria-hidden />}>
            {recalls.length === 0 && <Empty>Aucun contrôle en retard.</Empty>}
            <ul className="grid gap-1">
              {recalls.map(({ c, p }) => (
                <li key={c.id}>
                  <button className="w-full text-start rounded-xl px-3 py-2 hover:bg-surface-2 cursor-pointer" onClick={() => go({ tab: 'patient', patientId: p!.id })}>
                    <span className="font-bold">{p!.fullName}</span>
                    <span className="block text-muted text-[13px]">Contrôle prévu le {formatDateFr(c.nextVisit!)} · {c.diagnostic}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Dernières consultations">
            <ul className="grid gap-1">
              {[...data.consultations].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map((c) => {
                const p = data.patients.find((x) => x.id === c.patientId);
                if (!p) return null;
                return (
                  <li key={c.id}>
                    <button className="w-full text-start rounded-xl px-3 py-2 hover:bg-surface-2 cursor-pointer" onClick={() => go({ tab: 'patient', patientId: p.id })}>
                      <span className="flex justify-between gap-2">
                        <span className="font-bold truncate">{p.fullName}</span>
                        <span className="text-muted text-[13px] num">{formatDateFr(c.date)}</span>
                      </span>
                      <span className="block text-muted text-[13px] truncate">{c.diagnostic || c.motif}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
};
