import React, { useState } from 'react';
import { ArrowLeft, Pencil, Stethoscope, Trash2 } from 'lucide-react';
import { usePro } from '../store';
import { ageLabel, formatDateFr } from '../clinical';
import { AllergyBanner, Avatar, Empty, Go, Section } from './ui';
import { PatientForm } from './PatientsView';
import { ConsultationView } from './ConsultationView';
import { OrdonnanceSheet } from './OrdonnanceSheet';

export const PatientView: React.FC<{ go: Go; patientId: string; consult: boolean }> = ({ go, patientId, consult }) => {
  const { data, upsertPatient, deletePatient } = usePro();
  const p = data.patients.find((x) => x.id === patientId);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  if (!p) {
    return (
      <div className="card p-5">
        <Empty>Ce dossier n’existe plus.</Empty>
        <button className="btn btn-ghost" onClick={() => go({ tab: 'patients' })}>Retour aux patients</button>
      </div>
    );
  }

  const history = data.consultations.filter((c) => c.patientId === p.id).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <button className="btn btn-ghost !min-h-[36px] mb-4" onClick={() => go({ tab: consult ? 'patient' : 'patients', patientId: p.id })}>
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden /> {consult ? 'Dossier' : 'Patients'}
      </button>

      <header className="flex flex-wrap items-center gap-4 mb-4">
        <Avatar name={p.fullName} size={56} />
        <div className="flex-1 min-w-[200px]">
          <h1 className="title text-[28px] sm:text-[34px]">{p.fullName}</h1>
          <p className="text-muted">
            {p.sex === 'F' ? 'Femme' : 'Homme'} · {ageLabel(p.birthDate)} ({formatDateFr(p.birthDate)})
            {p.bloodGroup ? ` · Groupe ${p.bloodGroup}` : ''}
            {p.phone ? ` · ${p.phone}` : ''}
            {p.wilaya ? ` · ${p.wilaya}` : ''}
          </p>
          {p.source === 'tibbi' && p.importedAt && (
            <p className="text-[13px] text-brand font-semibold mt-1">Reçu via TIBBI le {formatDateFr(p.importedAt.slice(0, 10))} · sections : {p.sharedSections.join(', ')}</p>
          )}
        </div>
        {!consult && (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => go({ tab: 'patient', patientId: p.id, consult: true })}>
              <Stethoscope className="w-4 h-4" aria-hidden /> Nouvelle consultation
            </button>
            <button className="btn btn-ghost" onClick={() => setEditing((v) => !v)}><Pencil className="w-4 h-4" aria-hidden /> Modifier</button>
          </div>
        )}
      </header>

      <div className="mb-4"><AllergyBanner allergies={p.allergies} /></div>

      {editing && (
        <div className="mb-4">
          <PatientForm initial={p} onCancel={() => setEditing(false)} onSave={(np) => { upsertPatient(np); setEditing(false); }} />
        </div>
      )}

      {consult ? (
        <ConsultationView patient={p} onDone={() => go({ tab: 'patient', patientId: p.id })} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div className="grid gap-4 content-start">
            <Section title="Antécédents">
              {p.chronicConditions.length ? (
                <div className="flex flex-wrap gap-2">{p.chronicConditions.map((c) => <span key={c} className="chip bg-surface-2">{c}</span>)}</div>
              ) : <Empty>Aucun antécédent renseigné.</Empty>}
              {p.notes && <p className="mt-3 text-[14px] rounded-xl bg-warn-bg text-warn px-3 py-2">Note privée : {p.notes}</p>}
            </Section>
            <Section title="Traitement en cours">
              {p.currentMedications.length ? (
                <ul className="grid gap-2">
                  {p.currentMedications.map((m) => (
                    <li key={m.name} className="flex justify-between gap-3 border-b border-line last:border-0 pb-2">
                      <span className="font-semibold">{m.name}</span>
                      <span className="text-muted text-[14px] text-end">{m.dosage}</span>
                    </li>
                  ))}
                </ul>
              ) : <Empty>Aucun traitement déclaré.</Empty>}
            </Section>
            <Section title="Analyses récentes">
              {p.labs.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-[14px]">
                    <thead><tr className="text-muted text-start"><th className="text-start font-semibold py-1">Examen</th><th className="text-end font-semibold">Résultat</th><th className="text-end font-semibold">Date</th></tr></thead>
                    <tbody>
                      {p.labs.map((l) => (
                        <tr key={l.name + l.date} className="border-t border-line">
                          <td className="py-2">{l.name}</td>
                          <td className={`text-end num font-bold ${l.abnormal ? 'text-alert' : ''}`}>{l.value} {l.unit}{l.abnormal ? ' ▲' : ''}</td>
                          <td className="text-end num text-muted">{formatDateFr(l.date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <Empty>Aucune analyse partagée.</Empty>}
            </Section>
            {p.vitals.length > 0 && (
              <Section title="Constantes partagées">
                <div className="grid grid-cols-[repeat(auto-fit,minmax(8em,1fr))] gap-2">
                  {p.vitals.map((v) => (
                    <div key={v.label + v.date} className="rounded-xl bg-surface p-3">
                      <div className="text-muted text-[13px]">{v.label}</div>
                      <div className="font-bold text-[20px] num">{v.value}</div>
                      <div className="text-muted text-[13px]">{formatDateFr(v.date)}</div>
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>

          <Section title={`Consultations (${history.length})`}>
            {history.length === 0 && <Empty>Pas encore de consultation. Commencez avec « Nouvelle consultation ».</Empty>}
            <ol className="grid gap-2">
              {history.map((c) => {
                const open = openId === c.id;
                return (
                  <li key={c.id} className="rounded-xl border border-line">
                    <button className="w-full text-start px-3 py-3 cursor-pointer" onClick={() => setOpenId(open ? null : c.id)} aria-expanded={open}>
                      <span className="flex justify-between gap-2">
                        <span className="font-bold">{c.diagnostic || c.motif}</span>
                        <span className="text-muted num text-[13px]">{formatDateFr(c.date)}</span>
                      </span>
                      <span className="block text-muted text-[14px]">
                        {c.motif}
                        {c.ta ? ` · TA ${c.ta}` : ''}{c.poids ? ` · ${c.poids}` : ''}{c.temperature ? ` · ${c.temperature} °C` : ''}
                      </span>
                    </button>
                    {open && (
                      <div className="px-3 pb-3 grid gap-3">
                        {c.examen && <p className="text-[14px]"><span className="font-semibold">Examen : </span>{c.examen}</p>}
                        {c.nextVisit && <p className="text-[14px]"><span className="font-semibold">Contrôle : </span>{formatDateFr(c.nextVisit)}</p>}
                        {c.prescription.length > 0 && <OrdonnanceSheet doctor={data.doctor} patient={p} consultation={c} compact />}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Section>
        </div>
      )}

      {!consult && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {!confirmDelete ? (
            <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 className="w-4 h-4" aria-hidden /> Supprimer le dossier</button>
          ) : (
            <>
              <span className="text-alert font-semibold">Supprimer {p.fullName} et ses {history.length} consultations ? Action définitive.</span>
              <button className="btn btn-danger" onClick={() => { deletePatient(p.id); go({ tab: 'patients' }); }}>Oui, supprimer</button>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Annuler</button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
