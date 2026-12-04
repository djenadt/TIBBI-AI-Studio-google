import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { usePro } from '../store';
import { uid } from '../clinical';
import type { ProPatient } from '../types';
import { Empty, Field, Go, PageHead, PatientLine, splitList } from './ui';

function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export const PatientForm: React.FC<{ initial?: ProPatient; onSave: (p: ProPatient) => void; onCancel: () => void }> = ({ initial, onSave, onCancel }) => {
  const [f, setF] = useState({
    fullName: initial?.fullName ?? '',
    birthDate: initial?.birthDate ?? '',
    sex: initial?.sex ?? ('F' as 'M' | 'F'),
    phone: initial?.phone ?? '',
    wilaya: initial?.wilaya ?? '',
    bloodGroup: initial?.bloodGroup ?? '',
    allergies: initial?.allergies.join(', ') ?? '',
    chronic: initial?.chronicConditions.join(', ') ?? '',
    notes: initial?.notes ?? '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const valid = f.fullName.trim().length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(f.birthDate);

  return (
    <form
      className="card p-4 sm:p-5 grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSave({
          id: initial?.id ?? uid('p'),
          source: initial?.source ?? 'manual',
          createdAt: initial?.createdAt ?? new Date().toISOString(),
          importedAt: initial?.importedAt,
          fullName: f.fullName.trim(),
          birthDate: f.birthDate,
          sex: f.sex,
          phone: f.phone.trim(),
          wilaya: f.wilaya.trim(),
          bloodGroup: f.bloodGroup || undefined,
          allergies: splitList(f.allergies),
          chronicConditions: splitList(f.chronic),
          currentMedications: initial?.currentMedications ?? [],
          labs: initial?.labs ?? [],
          vitals: initial?.vitals ?? [],
          sharedSections: initial?.sharedSections ?? [],
          notes: f.notes.trim() || undefined,
        });
      }}
    >
      <Field id="pf-name" label="Nom et prénom *" className="sm:col-span-2">
        <input id="pf-name" className="field" value={f.fullName} onChange={set('fullName')} autoComplete="off" required />
      </Field>
      <Field id="pf-birth" label="Date de naissance *">
        <input id="pf-birth" type="date" className="field" value={f.birthDate} onChange={set('birthDate')} required />
      </Field>
      <Field id="pf-sex" label="Sexe">
        <select id="pf-sex" className="field" value={f.sex} onChange={set('sex')}>
          <option value="F">Femme</option>
          <option value="M">Homme</option>
        </select>
      </Field>
      <Field id="pf-phone" label="Téléphone">
        <input id="pf-phone" className="field" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="05xx xx xx xx" />
      </Field>
      <Field id="pf-wilaya" label="Wilaya">
        <input id="pf-wilaya" className="field" value={f.wilaya} onChange={set('wilaya')} />
      </Field>
      <Field id="pf-blood" label="Groupe sanguin">
        <select id="pf-blood" className="field" value={f.bloodGroup} onChange={set('bloodGroup')}>
          <option value="">Inconnu</option>
          {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => <option key={g}>{g}</option>)}
        </select>
      </Field>
      <Field id="pf-allergies" label="Allergies (séparées par des virgules)">
        <input id="pf-allergies" className="field" value={f.allergies} onChange={set('allergies')} placeholder="Pénicilline, AINS…" />
      </Field>
      <Field id="pf-chronic" label="Antécédents / maladies chroniques" className="sm:col-span-2">
        <input id="pf-chronic" className="field" value={f.chronic} onChange={set('chronic')} placeholder="Diabète type 2, HTA…" />
      </Field>
      <Field id="pf-notes" label="Notes privées du médecin" className="sm:col-span-2">
        <textarea id="pf-notes" className="field" value={f.notes} onChange={set('notes')} />
      </Field>
      <div className="sm:col-span-2 flex flex-wrap gap-2 justify-end">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Annuler</button>
        <button type="submit" className="btn btn-primary" disabled={!valid}>Enregistrer</button>
      </div>
    </form>
  );
};

export const PatientsView: React.FC<{ go: Go }> = ({ go }) => {
  const { data, upsertPatient } = usePro();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => {
    const nq = norm(q.trim());
    const lastVisit = (id: string) => data.consultations.reduce((m, c) => (c.patientId === id && c.date > m ? c.date : m), '');
    return data.patients
      .filter((p) => !nq || norm(`${p.fullName} ${p.phone ?? ''} ${p.chronicConditions.join(' ')}`).includes(nq))
      .sort((a, b) => lastVisit(b.id).localeCompare(lastVisit(a.id)) || a.fullName.localeCompare(b.fullName));
  }, [q, data]);

  return (
    <div>
      <PageHead
        title="Patients"
        sub={`${data.patients.length} dossiers · ${data.patients.filter((p) => p.source === 'tibbi').length} reçus via TIBBI`}
        right={!adding && <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="w-4 h-4" aria-hidden /> Nouveau patient</button>}
      />
      {adding && (
        <div className="mb-5">
          <PatientForm
            onCancel={() => setAdding(false)}
            onSave={(p) => {
              upsertPatient(p);
              setAdding(false);
              go({ tab: 'patient', patientId: p.id });
            }}
          />
        </div>
      )}
      <div className="relative mb-3 max-w-xl">
        <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input id="patient-search" className="field !ps-9" placeholder="Nom, téléphone, pathologie…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un patient" />
      </div>
      <div className="card p-2">
        {list.length === 0 && <div className="px-3"><Empty>Aucun patient ne correspond à « {q} ».</Empty></div>}
        {list.map((p) => <PatientLine key={p.id} p={p} onClick={() => go({ tab: 'patient', patientId: p.id })} />)}
      </div>
    </div>
  );
};
