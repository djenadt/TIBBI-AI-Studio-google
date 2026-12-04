/**
 * Payloads exchanged between TIBBI (family app) and TIBBI Pro (doctor app)
 * through the encrypted share codec. Keep them small: they may travel in a QR.
 */

/** Patient → doctor: what the patient chose to share (kind 'P'). */
export interface SharedPatientRecord {
  fullName: string;
  birthDate: string; // YYYY-MM-DD
  sex: 'M' | 'F';
  bloodGroup?: string;
  phone?: string;
  wilaya?: string;
  allergies: string[];
  chronicConditions: string[];
  currentMedications: { name: string; dosage: string }[];
  labs: { name: string; value: string; unit: string; date: string; abnormal: boolean }[];
  vitals: { label: string; value: string; date: string }[];
  sharedSections: string[];
}

export interface RxLine {
  drug: string;
  dosage: string;
  duration: string;
  instructions: string;
}

/** Doctor → patient: an ordonnance the patient can import into TIBBI (kind 'R'). */
export interface SharedPrescription {
  doctorName: string;
  specialty: string;
  date: string; // YYYY-MM-DD
  patientName: string;
  lines: RxLine[];
  diagnostic?: string;
}
