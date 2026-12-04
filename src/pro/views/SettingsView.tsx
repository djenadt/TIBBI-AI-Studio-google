import React, { useState } from 'react';
import { Download, Lock, RotateCcw, Upload } from 'lucide-react';
import { isProData, usePro } from '../store';
import { localDate } from '../clinical';
import { buildDemoData } from '../demoData';
import type { DoctorProfile } from '../types';
import { Field, PageHead, Section } from './ui';

export const SettingsView: React.FC = () => {
  const { data, setDoctor, hasPin, setPin, lock, replaceAll, resetDemo, storageOk } = usePro();
  const [doc, setDoc] = useState<DoctorProfile>(data.doctor);
  const [savedMsg, setSavedMsg] = useState('');
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState('');

  const setD = (k: keyof DoctorProfile) => (e: React.ChangeEvent<HTMLInputElement>) => setDoc({ ...doc, [k]: e.target.value });
  const pinValid = /^\d{4,8}$/.test(pin1) && pin1 === pin2;

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tibbi-pro-sauvegarde-${localDate()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div>
      <PageHead title="Réglages" sub="Profil du cabinet, sécurité et sauvegarde" />
      {!storageOk && (
        <p className="rounded-xl bg-alert-bg text-alert font-semibold px-3 py-2 mb-4">Le stockage de ce navigateur est indisponible : vos modifications seront perdues à la fermeture.</p>
      )}
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Section title="Cabinet (en-tête de l’ordonnance)">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setDoctor(doc); setSavedMsg('Profil enregistré'); window.setTimeout(() => setSavedMsg(''), 2000); }}>
            <Field id="d-name" label="Nom et prénom" className="sm:col-span-2"><input id="d-name" className="field" value={doc.fullName} onChange={setD('fullName')} /></Field>
            <Field id="d-spec" label="Spécialité"><input id="d-spec" className="field" value={doc.specialty} onChange={setD('specialty')} /></Field>
            <Field id="d-ordre" label="N° d’inscription à l’Ordre"><input id="d-ordre" className="field" value={doc.ordreNumber} onChange={setD('ordreNumber')} /></Field>
            <Field id="d-addr" label="Adresse du cabinet" className="sm:col-span-2"><input id="d-addr" className="field" value={doc.address} onChange={setD('address')} /></Field>
            <Field id="d-wilaya" label="Wilaya"><input id="d-wilaya" className="field" value={doc.wilaya} onChange={setD('wilaya')} /></Field>
            <Field id="d-phone" label="Téléphone"><input id="d-phone" className="field" inputMode="tel" value={doc.phone} onChange={setD('phone')} /></Field>
            <div className="sm:col-span-2 flex items-center gap-3 justify-end">
              {savedMsg && <span className="text-brand font-semibold" role="status">{savedMsg}</span>}
              <button className="btn btn-primary">Enregistrer</button>
            </div>
          </form>
        </Section>

        <div className="grid gap-4">
          <Section title="Code PIN et chiffrement" right={<Lock className="w-4 h-4 text-muted" aria-hidden />}>
            <p className="text-[14px] text-muted mb-3">
              {hasPin
                ? 'Actif : les dossiers sont chiffrés (AES-256) dans ce navigateur et l’application se verrouille.'
                : 'Inactif : les dossiers sont stockés en clair dans ce navigateur. Définissez un PIN avant d’utiliser de vraies données.'}
            </p>
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
              e.preventDefault();
              if (!pinValid) return;
              setPin(pin1);
              setPin1(''); setPin2('');
              setPinMsg('PIN enregistré. Notez-le : sans lui, les données sont illisibles.');
            }}>
              <Field id="pin1" label={hasPin ? 'Nouveau PIN (4 à 8 chiffres)' : 'PIN (4 à 8 chiffres)'}><input id="pin1" className="field mono" type="password" inputMode="numeric" autoComplete="new-password" value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, ''))} /></Field>
              <Field id="pin2" label="Confirmer le PIN"><input id="pin2" className="field mono" type="password" inputMode="numeric" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} /></Field>
              <div className="sm:col-span-2 flex flex-wrap gap-2">
                <button className="btn btn-primary" disabled={!pinValid}>{hasPin ? 'Changer le PIN' : 'Activer le PIN'}</button>
                {hasPin && <button type="button" className="btn btn-ghost" onClick={lock}>Verrouiller maintenant</button>}
                {hasPin && <button type="button" className="btn btn-danger" onClick={() => { setPin(null); setPinMsg('PIN retiré : données stockées en clair.'); }}>Retirer le PIN</button>}
              </div>
              {pinMsg && <p className="sm:col-span-2 text-[14px] font-semibold" role="status">{pinMsg}</p>}
            </form>
          </Section>

          <Section title="Sauvegarde">
            <p className="text-[14px] text-muted mb-3">Les données restent sur cet appareil. Exportez régulièrement une sauvegarde : vider le navigateur les efface. Le fichier exporté n’est pas chiffré, gardez-le en lieu sûr.</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-ghost" onClick={exportBackup}><Download className="w-4 h-4" aria-hidden /> Exporter (.json)</button>
              <label className="btn btn-ghost" htmlFor="restore-file"><Upload className="w-4 h-4" aria-hidden /> Restaurer</label>
              <input id="restore-file" type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text());
                  if (!isProData(parsed)) throw new Error('invalid');
                  replaceAll(parsed);
                  setDoc(parsed.doctor);
                  setImportMsg(`Sauvegarde restaurée : ${parsed.patients.length} patients.`);
                } catch {
                  setImportMsg('Fichier non reconnu comme sauvegarde TIBBI Pro.');
                }
              }} />
            </div>
            {importMsg && <p className="text-[14px] font-semibold mt-2" role="status">{importMsg}</p>}
          </Section>

          <Section title="Données de démonstration">
            {!confirmReset ? (
              <button className="btn btn-danger" onClick={() => setConfirmReset(true)}><RotateCcw className="w-4 h-4" aria-hidden /> Remettre les données de démo</button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-alert font-semibold">Tout remplacer par les données fictives ?</span>
                <button className="btn btn-danger" onClick={() => { resetDemo(); setDoc(buildDemoData().doctor); setConfirmReset(false); }}>Oui</button>
                <button className="btn btn-ghost" onClick={() => setConfirmReset(false)}>Non</button>
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
};
