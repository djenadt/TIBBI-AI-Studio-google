import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Wand2 } from 'lucide-react';
import { usePro } from '../store';
import { ageLabel, uid } from '../clinical';
import { DEMO_SHARED_PATIENT } from '../demoData';
import { decodeShare, encodeShare, generateAccessCode, ShareDecodeError, type DecodeError } from '../../shared/shareCodec';
import type { SharedPatientRecord } from '../../shared/sharedTypes';
import type { ProPatient } from '../types';
import { AllergyBanner, Field, Go, PageHead, Section } from './ui';

const ERRORS: Record<DecodeError, string> = {
  format: 'Jeton non reconnu. Il doit commencer par TIBBI1.',
  code: 'Code d’accès incorrect.',
  expired: 'Ce partage a expiré. Demandez au patient d’en générer un nouveau.',
  kind: 'Ce jeton est une ordonnance, pas un dossier patient.',
};

function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

export const ImportView: React.FC<{ go: Go }> = ({ go }) => {
  const { data, upsertPatient } = usePro();
  const [token, setToken] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ rec: SharedPatientRecord; exp: number } | null>(null);
  const [demoCode, setDemoCode] = useState('');

  const match = preview ? data.patients.find((p) => norm(p.fullName) === norm(preview.rec.fullName) && p.birthDate === preview.rec.birthDate) : undefined;

  const open = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const env = await decodeShare<SharedPatientRecord>(token, code, 'P');
      setPreview({ rec: env.data, exp: env.exp });
    } catch (err) {
      setError(err instanceof ShareDecodeError ? ERRORS[err.reason] : 'Lecture impossible.');
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!preview) return;
    const now = new Date().toISOString();
    const p: ProPatient = match
      ? { ...match, ...preview.rec, id: match.id, source: 'tibbi', createdAt: match.createdAt, importedAt: now, notes: match.notes }
      : { ...preview.rec, id: uid('p'), source: 'tibbi', createdAt: now, importedAt: now };
    upsertPatient(p);
    go({ tab: 'patient', patientId: p.id });
  };

  const makeDemo = async () => {
    const c = generateAccessCode();
    const t = await encodeShare('P', DEMO_SHARED_PATIENT, c, 2 * 3_600_000);
    setToken(t);
    setCode('');
    setDemoCode(c);
    setPreview(null);
    setError('');
  };

  return (
    <div>
      <PageHead title="Recevoir un dossier TIBBI" sub="Le patient partage depuis son application TIBBI : un jeton chiffré et un code à 8 caractères." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        <Section title="1. Jeton et code" right={<KeyRound className="w-4 h-4 text-muted" aria-hidden />}>
          <form className="grid gap-3" onSubmit={open}>
            <Field id="imp-token" label="Jeton reçu (SMS, WhatsApp, QR)">
              <textarea id="imp-token" className="field mono !text-[13px]" rows={4} value={token} onChange={(e) => setToken(e.target.value)} placeholder="TIBBI1.Pz.…" />
            </Field>
            <Field id="imp-code" label="Code d’accès donné par le patient">
              <input id="imp-code" className="field mono !text-[20px] tracking-widest uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX" autoComplete="off" />
            </Field>
            {error && <p className="text-alert font-semibold" role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={busy || !token.trim() || code.trim().length < 4}>{busy ? 'Déchiffrement…' : 'Ouvrir le dossier'}</button>
              <button type="button" className="btn btn-ghost" onClick={makeDemo}><Wand2 className="w-4 h-4" aria-hidden /> Générer un partage de démo</button>
            </div>
            {demoCode && (
              <p className="rounded-xl bg-mint px-3 py-2 text-[14px]">Démo : un jeton a été créé pour une patiente fictive. Son code est <b className="mono">{demoCode}</b>. Tapez-le ci-dessus.</p>
            )}
          </form>
          <div className="flex items-start gap-2 mt-4 text-muted text-[13px]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-[2px]" aria-hidden />
            <p>Déchiffrement AES-256 dans ce navigateur. Aucune donnée n’est envoyée à un serveur. Limite : sans serveur, un partage ne peut pas être révoqué avant son expiration.</p>
          </div>
        </Section>

        <Section title="2. Vérifier avant d’ajouter">
          {!preview ? (
            <p className="text-muted">Le contenu partagé s’affichera ici pour vérification.</p>
          ) : (
            <div className="grid gap-3">
              <div>
                <div className="title text-[24px]">{preview.rec.fullName}</div>
                <div className="text-muted">{preview.rec.sex === 'F' ? 'Femme' : 'Homme'} · {ageLabel(preview.rec.birthDate)}{preview.rec.bloodGroup ? ` · ${preview.rec.bloodGroup}` : ''}{preview.rec.wilaya ? ` · ${preview.rec.wilaya}` : ''}</div>
                <div className="text-[13px] text-muted">Partage valable jusqu’au {new Date(preview.exp).toLocaleString('fr-DZ', { dateStyle: 'short', timeStyle: 'short' })}</div>
              </div>
              <AllergyBanner allergies={preview.rec.allergies} />
              <ul className="text-[14px] grid gap-1">
                <li><b>Antécédents :</b> {preview.rec.chronicConditions.join(', ') || '—'}</li>
                <li><b>Traitement :</b> {preview.rec.currentMedications.map((m) => m.name).join(', ') || '—'}</li>
                <li><b>Analyses :</b> {preview.rec.labs.length} résultat(s){preview.rec.labs.some((l) => l.abnormal) ? `, dont ${preview.rec.labs.filter((l) => l.abnormal).length} anormal(aux)` : ''}</li>
                <li><b>Sections partagées :</b> {preview.rec.sharedSections.join(', ')}</li>
              </ul>
              {match && <p className="rounded-xl bg-warn-bg text-warn px-3 py-2 text-[14px] font-semibold">Ce patient existe déjà. Les données partagées mettront à jour son dossier ; vos notes et consultations sont conservées.</p>}
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={confirm}>{match ? 'Mettre à jour le dossier' : 'Ajouter à mes patients'}</button>
                <button className="btn btn-ghost" onClick={() => setPreview(null)}>Ignorer</button>
              </div>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
};
