/**
 * Sample data for TIBBI Pro (fictitious people). Dates are relative to today
 * so the agenda always opens mid-day with realistic content.
 */
import type { SharedPatientRecord } from '../shared/sharedTypes';
import { addDays, localDate } from './clinical';
import type { ProData } from './types';

export function buildDemoData(today: string = localDate()): ProData {
  const d = (n: number) => addDays(today, n);
  const iso = (n: number) => new Date(`${d(n)}T09:00:00`).toISOString();
  return {
    version: 1,
    doctor: {
      fullName: 'Nadia Hamidi',
      specialty: 'Médecine générale',
      address: '12 rue Larbi Ben M’hidi',
      wilaya: 'Blida',
      phone: '025 00 00 00',
      ordreNumber: '09/0000',
    },
    patients: [
      {
        id: 'p_saidi',
        source: 'tibbi',
        createdAt: iso(-120),
        importedAt: iso(-2),
        fullName: 'Mohamed Saidi',
        birthDate: '1958-03-14',
        sex: 'M',
        bloodGroup: 'A+',
        phone: '0550 00 00 01',
        wilaya: 'Blida',
        allergies: ['Pénicilline'],
        chronicConditions: ['Diabète type 2', 'HTA'],
        currentMedications: [
          { name: 'Metformine 850 mg', dosage: '1 cp matin et soir' },
          { name: 'Amlodipine 5 mg', dosage: '1 cp le matin' },
        ],
        labs: [
          { name: 'HbA1c', value: '7.9', unit: '%', date: d(-6), abnormal: true },
          { name: 'Glycémie à jeun', value: '1.42', unit: 'g/L', date: d(-6), abnormal: true },
          { name: 'Créatinine', value: '11.5', unit: 'mg/L', date: d(-6), abnormal: false },
        ],
        vitals: [
          { label: 'TA', value: '14/9', date: d(-3) },
          { label: 'Poids', value: '84 kg', date: d(-3) },
        ],
        sharedSections: ['identité', 'allergies', 'traitements', 'analyses', 'constantes'],
      },
      {
        id: 'p_benali',
        source: 'manual',
        createdAt: iso(-60),
        fullName: 'Amina Benali',
        birthDate: '1991-11-02',
        sex: 'F',
        bloodGroup: 'O+',
        phone: '0661 00 00 02',
        wilaya: 'Blida',
        allergies: [],
        chronicConditions: ['Asthme léger'],
        currentMedications: [{ name: 'Salbutamol spray', dosage: '2 bouffées si gêne' }],
        labs: [],
        vitals: [],
        sharedSections: [],
      },
      {
        id: 'p_kaci',
        source: 'tibbi',
        createdAt: iso(-30),
        importedAt: iso(-30),
        fullName: 'Yanis Kaci',
        birthDate: addDays(today, -640),
        sex: 'M',
        bloodGroup: 'B+',
        phone: '0770 00 00 03',
        wilaya: 'Médéa',
        allergies: ['Ibuprofène'],
        chronicConditions: [],
        currentMedications: [],
        labs: [],
        vitals: [{ label: 'Poids', value: '11.2 kg', date: d(-30) }],
        sharedSections: ['identité', 'allergies', 'vaccins'],
      },
      {
        id: 'p_touati',
        source: 'manual',
        createdAt: iso(-200),
        fullName: 'Fatiha Touati',
        birthDate: '1969-07-21',
        sex: 'F',
        phone: '0555 00 00 04',
        wilaya: 'Blida',
        allergies: [],
        chronicConditions: ['Hypothyroïdie'],
        currentMedications: [{ name: 'Lévothyroxine 75 µg', dosage: '1 cp à jeun' }],
        labs: [{ name: 'TSH', value: '2.1', unit: 'mUI/L', date: d(-40), abnormal: false }],
        vitals: [],
        sharedSections: [],
      },
    ],
    consultations: [
      {
        id: 'c_1',
        patientId: 'p_saidi',
        date: d(-35),
        motif: 'Suivi diabète et tension',
        examen: 'Pieds sans lésion. Pouls périphériques perçus.',
        diagnostic: 'DT2 déséquilibré, HTA non contrôlée',
        ta: '15/9',
        poids: '85 kg',
        prescription: [
          { drug: 'Metformine 850 mg', dosage: '1 cp matin et soir', duration: '3 mois', instructions: 'au cours des repas' },
          { drug: 'Amlodipine 5 mg', dosage: '1 cp le matin', duration: '3 mois', instructions: '' },
        ],
        nextVisit: d(0),
      },
      {
        id: 'c_2',
        patientId: 'p_kaci',
        date: d(-30),
        motif: 'Fièvre 38,5 °C depuis 2 jours',
        examen: 'Tympans congestifs à droite.',
        diagnostic: 'Otite moyenne aiguë droite',
        temperature: '38.5',
        poids: '11.2 kg',
        prescription: [
          { drug: 'Paracétamol sirop 2,4 %', dosage: '1 dose-poids toutes les 6 h', duration: '3 jours', instructions: 'si fièvre' },
        ],
      },
      {
        id: 'c_3',
        patientId: 'p_benali',
        date: d(-14),
        motif: 'Toux nocturne',
        examen: 'Sibilants discrets, SpO2 98 %.',
        diagnostic: 'Asthme intermittent',
        prescription: [{ drug: 'Salbutamol 100 µg spray', dosage: '2 bouffées si gêne', duration: '1 mois', instructions: 'max 8 bouffées/jour' }],
      },
    ],
    appointments: [
      { id: 'a_1', patientId: 'p_touati', patientName: 'Fatiha Touati', date: d(0), time: '08:30', motif: 'Résultats TSH', status: 'vu' },
      { id: 'a_2', patientId: 'p_saidi', patientName: 'Mohamed Saidi', date: d(0), time: '09:15', motif: 'Suivi diabète', status: 'arrive' },
      { id: 'a_3', patientName: 'Karim Mansouri', date: d(0), time: '10:00', motif: 'Certificat médical sport', status: 'prevu' },
      { id: 'a_4', patientId: 'p_benali', patientName: 'Amina Benali', date: d(0), time: '10:45', motif: 'Contrôle asthme', status: 'prevu' },
      { id: 'a_5', patientName: 'Lina Cherif', date: d(0), time: '11:30', motif: 'Première consultation', status: 'prevu' },
      { id: 'a_6', patientId: 'p_kaci', patientName: 'Yanis Kaci', date: d(1), time: '09:00', motif: 'Vaccin 18 mois', status: 'prevu' },
    ],
  };
}

/** A patient as the TIBBI family app would share it — used to demo the import flow. */
export const DEMO_SHARED_PATIENT: SharedPatientRecord = {
  fullName: 'Samira Boudiaf',
  birthDate: '1984-05-09',
  sex: 'F',
  bloodGroup: 'AB+',
  phone: '0698 00 00 05',
  wilaya: 'Alger',
  allergies: ['Sulfamides'],
  chronicConditions: ['Migraine'],
  currentMedications: [{ name: 'Sumatriptan 50 mg', dosage: '1 cp en début de crise' }],
  labs: [
    { name: 'Hémoglobine', value: '11.2', unit: 'g/dL', date: '2026-11-20', abnormal: true },
    { name: 'Ferritine', value: '9', unit: 'ng/mL', date: '2026-11-20', abnormal: true },
  ],
  vitals: [{ label: 'TA', value: '12/7', date: '2026-11-28' }],
  sharedSections: ['identité', 'allergies', 'traitements', 'analyses'],
};
