import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, FileDown, Plus, Send, X } from 'lucide-react';
import { usePro } from '../store';
import { addDays, allergyAlerts, cleanRx, emptyRx, localDate, ordonnanceText, RX_TEMPLATES, uid } from '../clinical';
import type { Consultation, ProPatient } from '../types';
import type { RxLine, SharedPrescription } from '../../shared/sharedTypes';
import { encodeShare, generateAccessCode } from '../../shared/shareCodec';
import { OrdonnanceSheet } from './OrdonnanceSheet';
import { Field, Section } from './ui';

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function downloadPdf(text: string, fileName: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ format: 'a5' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const lines = doc.splitTextToSize(text, 128);
  doc.text(lines, 10, 14);
  doc.save(fileName);
}

const NEXT_OPTIONS = [
  { label: 'Pas de contrôle', days: 0 },
  { label: 'Dans 1 semaine', days: 7 },
  { label: 'Dans 1 mois', days: 30 },
  { label: 'Dans 3 mois', days: 90 },
];

export const ConsultationView: React.FC<{ patient: ProPatient; onDone: () => void }> = ({ patient, onDone }) => {
  const { data, addConsultation, setAppointmentStatus } = usePro();
  const today = localDate();
  const [f, setF] = useState({ date: today, motif: '', examen: '', diagnostic: '', ta: '', poids: '', temperature: '', next: 0 });
  const [rx, setRx] = useState<RxLine[]>([emptyRx()]);
  const [ackAllergy, setAckAllergy] = useState(false);
  const [saved, setSaved] = useState<Consultation | null>(null);
  const [msg, setMsg] = useState('');
  const [share, setShare] = useState<{ code: string; token: string } | null>(null);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: k === 'next' ? Number(e.target.value) : e.target.value });
  const setLine = (i: number, k: keyof RxLine, v: string) => setRx(rx.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const alertsByLine = useMemo(() => rx.map((l) => allergyAlerts(l.drug, patient.allergies)), [rx, patient.allergies]);
  const hasAlert = alertsByLine.some((a) => a.length > 0);
  const canSave = (f.motif.trim() !== '' || f.diagnostic.trim() !== '') && (!hasAlert || ackAllergy);

  const draft: Consultation = {
    id: 'draft',
    patientId: patient.id,
    date: f.date,
    motif: f.motif.trim(),
    examen: f.examen.trim(),
    diagnostic: f.diagnostic.trim(),
    ta: f.ta.trim() || undefined,
    poids: f.poids.trim() || undefined,
    temperature: f.temperature.trim() || undefined,
    prescription: cleanRx(rx),
    nextVisit: f.next ? addDays(f.date, f.next) : undefined,
  };

  const save = () => {
    if (!canSave) return;
    const c = { ...draft, id: uid('c') };
    addConsultation(c);
    data.appointments
      .filter((a) => a.patientId === patient.id && a.date === c.date && a.status !== 'vu')
      .forEach((a) => setAppointmentStatus(a.id, 'vu'));
    setSaved(c);
  };

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(''), 2500);
  };

  if (saved) {
    const text = ordonnanceText(data.doctor, patient, saved);
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        <Section title="Consultation enregistrée" right={<Check className="w-5 h-5 text-brand" aria-hidden />}>
          <p className="text-muted mb-4">{saved.diagnostic || saved.motif}{saved.nextVisit ? ` · contrôle le ${saved.nextVisit.split('-').reverse().join('/')}` : ''}</p>
          {saved.prescription.length > 0 && (
            <div className="grid gap-2">
              <button className="btn btn-ghost justify-start" onClick={async () => flash((await copy(text)) ? 'Ordonnance copiée' : 'Copie impossible ici, sélectionnez le texte')}>
                <Copy className="w-4 h-4" aria-hidden /> Copier le texte de l’ordonnance
              </button>
              <button className="btn btn-ghost justify-start" onClick={() => downloadPdf(text, `ordonnance-${patient.fullName.replace(/\s+/g, '-')}-${saved.date}.pdf`).catch(() => flash('PDF indisponible'))}>
                <FileDown className="w-4 h-4" aria-hidden /> Télécharger en PDF (A5)
              </button>
              <button
                className="btn btn-primary justify-start"
                onClick={async () => {
                  const code = generateAccessCode();
                  const payload: SharedPrescription = {
                    doctorName: data.doctor.fullName,
                    specialty: data.doctor.specialty,
                    date: saved.date,
                    patientName: patient.fullName,
                    lines: saved.prescription,
                    diagnostic: saved.diagnostic || undefined,
                  };
                  const token = await encodeShare('R', payload, code, 7 * 86_400_000);
                  setShare({ code, token });
                }}
              >
                <Send className="w-4 h-4" aria-hidden /> Envoyer au patient (code TIBBI)
              </button>
              {msg && <p className="text-brand font-semibold text-[14px]" role="status">{msg}</p>}
              {share && (
                <div className="rounded-xl bg-mint p-3 mt-2 grid gap-2">
                  <div className="text-[14px]">Code à dicter au patient :</div>
                  <div className="title text-[30px] text-brand num">{share.code}</div>
                  <div className="text-[13px] text-muted">Le patient colle le jeton dans TIBBI puis saisit ce code. Valable 7 jours. Le jeton seul ne permet pas de lire l’ordonnance.</div>
                  <textarea readOnly className="field mono !text-[12px]" rows={3} value={share.token} aria-label="Jeton chiffré de l’ordonnance" onFocus={(e) => e.currentTarget.select()} />
                  <button className="btn btn-ghost" onClick={async () => flash((await copy(share.token)) ? 'Jeton copié, à envoyer par SMS ou WhatsApp' : 'Copie impossible ici, sélectionnez le texte')}>
                    <Copy className="w-4 h-4" aria-hidden /> Copier le jeton
                  </button>
                </div>
              )}
            </div>
          )}
          <button className="btn btn-ghost mt-4" onClick={onDone}>Terminer et revenir au dossier</button>
        </Section>
        {saved.prescription.length > 0 && <OrdonnanceSheet doctor={data.doctor} patient={patient} consultation={saved} />}
      </div>
    );
  }

  return (
    <form className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="grid gap-4">
        <Section title="Consultation">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="c-motif" label="Motif *" className="sm:col-span-2">
              <input id="c-motif" className="field" value={f.motif} onChange={set('motif')} placeholder="Fièvre, toux, suivi…" />
            </Field>
            <div className="sm:col-span-2 grid grid-cols-3 gap-2">
              <Field id="c-ta" label="TA (cmHg)"><input id="c-ta" className="field" value={f.ta} onChange={set('ta')} placeholder="13/8" /></Field>
              <Field id="c-poids" label="Poids"><input id="c-poids" className="field" value={f.poids} onChange={set('poids')} placeholder="72 kg" /></Field>
              <Field id="c-temp" label="T° (°C)"><input id="c-temp" className="field" inputMode="decimal" value={f.temperature} onChange={set('temperature')} placeholder="37.2" /></Field>
            </div>
            <Field id="c-examen" label="Examen clinique" className="sm:col-span-2">
              <textarea id="c-examen" className="field" value={f.examen} onChange={set('examen')} />
            </Field>
            <Field id="c-diag" label="Diagnostic" className="sm:col-span-2">
              <input id="c-diag" className="field" value={f.diagnostic} onChange={set('diagnostic')} />
            </Field>
            <Field id="c-date" label="Date">
              <input id="c-date" type="date" className="field" value={f.date} onChange={set('date')} />
            </Field>
            <Field id="c-next" label="Prochain contrôle">
              <select id="c-next" className="field" value={f.next} onChange={set('next')}>
                {NEXT_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
              </select>
            </Field>
          </div>
        </Section>

        <Section title="Ordonnance">
          <div className="flex flex-wrap gap-2 mb-3">
            {patient.currentMedications.length > 0 && (
              <button type="button" className="btn btn-ghost !min-h-[34px] !px-3 !text-[13px]" onClick={() => setRx([...cleanRx(rx), ...patient.currentMedications.map((m) => ({ drug: m.name, dosage: m.dosage, duration: '1 mois', instructions: '' }))])}>
                Renouveler le traitement en cours
              </button>
            )}
            {RX_TEMPLATES.map((t) => (
              <button key={t.label} type="button" className="btn btn-ghost !min-h-[34px] !px-3 !text-[13px]" onClick={() => setRx([...cleanRx(rx), ...t.lines.map((l) => ({ ...l }))])}>
                {t.label}
              </button>
            ))}
          </div>
          <ol className="grid gap-3">
            {rx.map((l, i) => (
              <li key={i} className={`rounded-xl border p-3 grid gap-2 ${alertsByLine[i].length ? 'border-alert bg-alert-bg' : 'border-line'}`}>
                <div className="flex gap-2">
                  <input id={`rx-drug-${i}`} className="field font-semibold" placeholder="Médicament et dosage (ex. Amoxicilline 1 g)" value={l.drug} onChange={(e) => setLine(i, 'drug', e.target.value)} aria-label={`Médicament ${i + 1}`} />
                  <button type="button" className="btn btn-ghost !px-3" onClick={() => setRx(rx.length > 1 ? rx.filter((_, j) => j !== i) : [emptyRx()])} aria-label={`Retirer la ligne ${i + 1}`}><X className="w-4 h-4" aria-hidden /></button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input id={`rx-dosage-${i}`} className="field" placeholder="Posologie" value={l.dosage} onChange={(e) => setLine(i, 'dosage', e.target.value)} aria-label="Posologie" />
                  <input id={`rx-duration-${i}`} className="field" placeholder="Durée" value={l.duration} onChange={(e) => setLine(i, 'duration', e.target.value)} aria-label="Durée" />
                  <input id={`rx-instr-${i}`} className="field" placeholder="Consignes" value={l.instructions} onChange={(e) => setLine(i, 'instructions', e.target.value)} aria-label="Consignes" />
                </div>
                {alertsByLine[i].map((a) => (
                  <p key={a.allergy} className="flex items-center gap-2 text-alert font-semibold text-[14px]">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden /> Allergie déclarée « {a.allergy} » · {a.family}
                  </p>
                ))}
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setRx([...rx, emptyRx()])}><Plus className="w-4 h-4" aria-hidden /> Ajouter un médicament</button>
          <p className="text-muted text-[13px] mt-3">Le contrôle des allergies est une aide limitée à quelques familles courantes. Il ne remplace pas votre vérification.</p>
        </Section>

        {hasAlert && (
          <label className="flex items-start gap-2 rounded-xl bg-alert-bg text-alert p-3 font-semibold cursor-pointer" htmlFor="ack-allergy">
            <input id="ack-allergy" type="checkbox" className="mt-1 w-5 h-5" checked={ackAllergy} onChange={(e) => setAckAllergy(e.target.checked)} />
            Je confirme cette prescription malgré l’allergie signalée.
          </label>
        )}
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" className="btn btn-ghost" onClick={onDone}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={!canSave}><Check className="w-4 h-4" aria-hidden /> Enregistrer la consultation</button>
        </div>
      </div>

      <div className="lg:sticky lg:top-4 grid gap-2">
        <div className="text-muted text-[13px] font-semibold">Aperçu de l’ordonnance</div>
        <OrdonnanceSheet doctor={data.doctor} patient={patient} consultation={draft} />
      </div>
    </form>
  );
};
