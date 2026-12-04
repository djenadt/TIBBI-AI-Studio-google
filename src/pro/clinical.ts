/**
 * TIBBI Pro — pure clinical helpers (no React, no storage) so they can be unit tested.
 */
import type { RxLine } from '../shared/sharedTypes';
import type { Consultation, DoctorProfile, ProPatient } from './types';

/** Local calendar date as YYYY-MM-DD (never toISOString, which is UTC). */
export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + days));
}

/** Age label in French: "34 ans", "18 mois", "3 sem." */
export function ageLabel(birthDate: string, today: string = localDate()): string {
  if (!birthDate) return '—';
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months -= 1;
  if (months < 0) return '—';
  if (months >= 24) return `${Math.floor(months / 12)} ans`;
  if (months >= 1) return `${months} mois`;
  const days = Math.round((new Date(ty, tm - 1, td).getTime() - new Date(by, bm - 1, bd).getTime()) / 86_400_000);
  return `${Math.max(0, Math.floor(days / 7))} sem.`;
}

export function formatDateFr(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-DZ', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function uid(prefix: string): string {
  const r = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${r[0].toString(36)}${r[1].toString(36)}`;
}

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Drug families with common Algerian brand/DCI names. Deliberately small and
 * conservative: this is a reminder, not a validated interaction database.
 */
const FAMILIES: { family: string; allergyKeys: string[]; drugs: string[] }[] = [
  {
    family: 'Pénicillines',
    allergyKeys: ['penicil', 'amoxicil', 'betalactam', 'bêtalactam', 'بنسلين'],
    drugs: ['amoxicil', 'augmentin', 'clamoxyl', 'ampicil', 'oracillin', 'extencillin', 'penicil', 'flucloxacil', 'amoclan'],
  },
  {
    family: 'AINS / aspirine',
    allergyKeys: ['ains', 'aspirin', 'ibuprof', 'anti-inflammatoire', 'diclofen', 'أسبرين'],
    drugs: ['aspirin', 'aspegic', 'ibuprof', 'brufen', 'advil', 'diclofen', 'voltaren', 'ketoprof', 'profenid', 'naproxen', 'piroxicam', 'feldene', 'meloxicam', 'mobic', 'nimesulide'],
  },
  {
    family: 'Sulfamides',
    allergyKeys: ['sulfa', 'sulfamid', 'cotrimox', 'bactrim'],
    drugs: ['bactrim', 'cotrimox', 'sulfamethox', 'sulfadiaz'],
  },
  {
    family: 'Céphalosporines (allergie croisée possible)',
    allergyKeys: ['penicil', 'cephalo', 'céphalo'],
    drugs: ['cef', 'ceph', 'rocephin', 'oroken', 'zinnat'],
  },
  {
    family: 'Codéine / opioïdes',
    allergyKeys: ['codein', 'morphin', 'opio', 'tramadol'],
    drugs: ['codein', 'codoliprane', 'tramadol', 'topalgic', 'morphin', 'ixprim'],
  },
  {
    family: 'Iode / produits de contraste',
    allergyKeys: ['iode', 'iod', 'contraste'],
    drugs: ['betadine', 'povidone', 'iod'],
  },
];

export interface AllergyAlert {
  allergy: string;
  family: string;
}

/** Returns allergy alerts for a drug name against the patient's declared allergies. */
export function allergyAlerts(drug: string, allergies: string[]): AllergyAlert[] {
  const d = norm(drug);
  if (d.trim().length < 3) return [];
  const out: AllergyAlert[] = [];
  for (const allergy of allergies) {
    const a = norm(allergy);
    // direct mention: allergy word appears in drug name or vice versa
    const words = a.split(/[^a-z؀-ۿ]+/).filter((w) => w.length >= 4);
    if (words.some((w) => d.includes(w))) {
      out.push({ allergy, family: 'Mention directe' });
      continue;
    }
    for (const f of FAMILIES) {
      if (f.allergyKeys.some((k) => a.includes(norm(k))) && f.drugs.some((k) => d.includes(k))) {
        out.push({ allergy, family: f.family });
        break;
      }
    }
  }
  return out;
}

export function emptyRx(): RxLine {
  return { drug: '', dosage: '', duration: '', instructions: '' };
}

export function cleanRx(lines: RxLine[]): RxLine[] {
  return lines.filter((l) => l.drug.trim() !== '').map((l) => ({
    drug: l.drug.trim(),
    dosage: l.dosage.trim(),
    duration: l.duration.trim(),
    instructions: l.instructions.trim(),
  }));
}

/** Plain-text ordonnance, for copy/paste into WhatsApp or a print template. */
export function ordonnanceText(doctor: DoctorProfile, patient: Pick<ProPatient, 'fullName' | 'birthDate'>, c: Pick<Consultation, 'date' | 'prescription'>): string {
  const head = [
    `Dr ${doctor.fullName}`,
    doctor.specialty,
    [doctor.address, doctor.wilaya].filter(Boolean).join(', '),
    doctor.phone ? `Tél. ${doctor.phone}` : '',
    doctor.ordreNumber ? `N° d'ordre ${doctor.ordreNumber}` : '',
  ].filter(Boolean);
  const lines = cleanRx(c.prescription).map((l, i) => {
    const detail = [l.dosage, l.duration ? `pendant ${l.duration}` : '', l.instructions].filter(Boolean).join(' — ');
    return `${i + 1}. ${l.drug}${detail ? `\n   ${detail}` : ''}`;
  });
  return [
    ...head,
    '',
    'ORDONNANCE',
    `${doctor.wilaya || ''}${doctor.wilaya ? ', le ' : 'Le '}${formatDateFr(c.date)}`,
    `Patient : ${patient.fullName} (${ageLabel(patient.birthDate, c.date)})`,
    '',
    ...lines,
  ].join('\n');
}

/** Prescription templates frequently used in general practice. */
export const RX_TEMPLATES: { label: string; lines: RxLine[] }[] = [
  {
    label: 'Angine bactérienne',
    lines: [
      { drug: 'Amoxicilline 1 g', dosage: '1 cp matin et soir', duration: '6 jours', instructions: 'au milieu du repas' },
      { drug: 'Paracétamol 1 g', dosage: '1 cp si fièvre ou douleur', duration: '5 jours', instructions: 'max 3 g/jour, 6 h entre prises' },
    ],
  },
  {
    label: 'Gastro-entérite',
    lines: [
      { drug: 'SRO (sels de réhydratation)', dosage: '1 sachet dans 200 ml après chaque selle', duration: '3 jours', instructions: '' },
      { drug: 'Racécadotril 100 mg', dosage: '1 gél. 3 fois/jour', duration: '3 jours', instructions: 'avant les repas' },
      { drug: 'Dompéridone 10 mg', dosage: '1 cp si nausées', duration: '3 jours', instructions: 'max 3 cp/jour' },
    ],
  },
  {
    label: 'Renouvellement HTA',
    lines: [
      { drug: 'Amlodipine 5 mg', dosage: '1 cp le matin', duration: '3 mois', instructions: 'QSP 3 mois' },
    ],
  },
  {
    label: 'Diabète type 2',
    lines: [
      { drug: 'Metformine 850 mg', dosage: '1 cp matin et soir', duration: '3 mois', instructions: 'au cours des repas' },
    ],
  },
];
