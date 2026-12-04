import type { RxLine, SharedPatientRecord } from '../shared/sharedTypes';

export interface DoctorProfile {
  fullName: string;
  specialty: string;
  address: string;
  wilaya: string;
  phone: string;
  ordreNumber: string;
}

export interface ProPatient extends SharedPatientRecord {
  id: string;
  source: 'manual' | 'tibbi';
  createdAt: string; // ISO
  importedAt?: string; // ISO, last TIBBI import
  notes?: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  motif: string;
  examen: string;
  diagnostic: string;
  ta?: string; // tension artérielle, ex. 13/8
  poids?: string;
  temperature?: string;
  prescription: RxLine[];
  nextVisit?: string; // YYYY-MM-DD
}

export type AppointmentStatus = 'prevu' | 'arrive' | 'vu' | 'absent';

export interface Appointment {
  id: string;
  patientId?: string;
  patientName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  motif: string;
  status: AppointmentStatus;
}

export interface ProData {
  version: 1;
  doctor: DoctorProfile;
  patients: ProPatient[];
  consultations: Consultation[];
  appointments: Appointment[];
}
