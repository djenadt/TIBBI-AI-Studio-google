import React from 'react';
import { ageLabel, cleanRx, formatDateFr } from '../clinical';
import type { Consultation, DoctorProfile, ProPatient } from '../types';

/** The ordonnance drawn as a real sheet of paper (always light, like the printed one). */
export const OrdonnanceSheet: React.FC<{
  doctor: DoctorProfile;
  patient: Pick<ProPatient, 'fullName' | 'birthDate'>;
  consultation: Pick<Consultation, 'date' | 'prescription'>;
  compact?: boolean;
}> = ({ doctor, patient, consultation, compact }) => {
  const lines = cleanRx(consultation.prescription);
  return (
    <article className={`paper ${compact ? 'p-4 text-[13px]' : 'p-5 sm:p-7 text-[14px]'}`} aria-label="Ordonnance">
      <header className="flex flex-wrap justify-between gap-3 pb-3 border-b-2 border-[#00875a]">
        <div>
          <div className="font-extrabold text-[17px]" style={{ fontFamily: 'Schibsted Grotesk, sans-serif' }}>Dr {doctor.fullName || '—'}</div>
          <div>{doctor.specialty}</div>
          {doctor.ordreNumber && <div className="text-[#555]">N° d’ordre : {doctor.ordreNumber}</div>}
        </div>
        <div className="text-end text-[#333]">
          <div>{doctor.address}</div>
          <div>{doctor.wilaya}</div>
          {doctor.phone && <div className="num">Tél. {doctor.phone}</div>}
        </div>
      </header>
      <div className="flex flex-wrap justify-between gap-2 py-3">
        <div><span className="text-[#555]">Patient : </span><b>{patient.fullName}</b> <span className="text-[#555]">({ageLabel(patient.birthDate, consultation.date)})</span></div>
        <div className="num">{doctor.wilaya ? `${doctor.wilaya}, le ` : 'Le '}{formatDateFr(consultation.date)}</div>
      </div>
      <h3 className="text-center font-extrabold tracking-[0.2em] text-[#00875a] my-2" style={{ fontFamily: 'Schibsted Grotesk, sans-serif' }}>ORDONNANCE</h3>
      {lines.length === 0 ? (
        <p className="text-[#777] italic py-6 text-center">Aucun médicament ajouté.</p>
      ) : (
        <ol className="grid gap-3 py-2">
          {lines.map((l, i) => (
            <li key={i} className="grid grid-cols-[22px_minmax(0,1fr)]">
              <span className="font-bold">{i + 1}.</span>
              <div>
                <div className="font-bold">{l.drug}</div>
                <div className="text-[#333]">
                  {[l.dosage, l.duration ? `pendant ${l.duration}` : '', l.instructions].filter(Boolean).join(' — ')}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <footer className="flex justify-end pt-4">
        <div className="w-44 h-16 border-t border-dashed border-[#999] text-center text-[12px] text-[#777] pt-1">Signature et cachet</div>
      </footer>
    </article>
  );
};
