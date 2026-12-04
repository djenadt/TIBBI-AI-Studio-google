/**
 * TIBBI Pro state: one ProData document kept in this browser.
 * With a PIN set, it is stored AES-GCM encrypted (key derived from the PIN);
 * without one, it is stored as plain JSON. Nothing is sent to a server.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { openVault, sealVault, type Vault } from '../shared/shareCodec';
import { buildDemoData } from './demoData';
import type { Appointment, AppointmentStatus, Consultation, DoctorProfile, ProData, ProPatient } from './types';

const KEY = 'tibbi_pro_v1';

type Status = 'loading' | 'locked' | 'ready';

interface Store {
  status: Status;
  data: ProData;
  hasPin: boolean;
  storageOk: boolean;
  unlock: (pin: string) => Promise<boolean>;
  lock: () => void;
  setPin: (pin: string | null) => void;
  setDoctor: (d: DoctorProfile) => void;
  upsertPatient: (p: ProPatient) => void;
  deletePatient: (id: string) => void;
  addConsultation: (c: Consultation) => void;
  addAppointment: (a: Appointment) => void;
  setAppointmentStatus: (id: string, s: AppointmentStatus) => void;
  deleteAppointment: (id: string) => void;
  replaceAll: (d: ProData) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

function readRaw(): { ok: boolean; value: string | null } {
  try {
    return { ok: true, value: localStorage.getItem(KEY) };
  } catch {
    return { ok: false, value: null };
  }
}

function isVault(x: unknown): x is Vault {
  return !!x && typeof x === 'object' && (x as Vault).enc === true;
}

export function isProData(x: unknown): x is ProData {
  const d = x as ProData;
  return !!d && d.version === 1 && Array.isArray(d.patients) && Array.isArray(d.consultations) && Array.isArray(d.appointments) && !!d.doctor;
}

export const ProStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<Status>('loading');
  const [data, setData] = useState<ProData>(() => buildDemoData());
  const [storageOk, setStorageOk] = useState(true);
  const vaultRef = useRef<Vault | null>(null);
  const pinRef = useRef<string | null>(null);
  const [hasPin, setHasPin] = useState(false);
  const loaded = useRef(false);
  const writeSeq = useRef(0);

  // Initial load
  useEffect(() => {
    const raw = readRaw();
    setStorageOk(raw.ok);
    if (raw.value) {
      try {
        const parsed = JSON.parse(raw.value);
        if (isVault(parsed)) {
          vaultRef.current = parsed;
          setHasPin(true);
          setStatus('locked');
          return;
        }
        if (isProData(parsed)) setData(parsed);
      } catch {
        /* corrupted storage: start from demo data */
      }
    }
    loaded.current = true;
    setStatus('ready');
  }, []);

  // Persist on every change once ready
  useEffect(() => {
    if (status !== 'ready' || !loaded.current) return;
    // Writes are not cancelled by locking; a sequence number keeps only the newest.
    const seq = ++writeSeq.current;
    const json = JSON.stringify(data);
    const pin = pinRef.current;
    (async () => {
      try {
        if (pin) {
          const v = await sealVault(json, pin);
          if (seq !== writeSeq.current) return;
          vaultRef.current = v;
          localStorage.setItem(KEY, JSON.stringify(v));
        } else {
          localStorage.setItem(KEY, json);
        }
      } catch {
        setStorageOk(false);
      }
    })();
  }, [data, status, hasPin]);

  const unlock = useCallback(async (pin: string) => {
    if (!vaultRef.current) return false;
    try {
      const json = await openVault(vaultRef.current, pin);
      const parsed = JSON.parse(json);
      if (!isProData(parsed)) return false;
      pinRef.current = pin;
      loaded.current = true;
      setData(parsed);
      setStatus('ready');
      return true;
    } catch {
      return false;
    }
  }, []);

  const lock = useCallback(() => {
    if (!pinRef.current) return;
    pinRef.current = null;
    loaded.current = false;
    setData(buildDemoData()); // drop decrypted data from memory/UI
    setStatus('locked');
  }, []);

  const setPin = useCallback((pin: string | null) => {
    pinRef.current = pin;
    setHasPin(!!pin);
  }, []);

  const mutate = useCallback((fn: (d: ProData) => ProData) => setData((d) => fn(d)), []);

  const store: Store = {
    status,
    data,
    hasPin,
    storageOk,
    unlock,
    lock,
    setPin,
    setDoctor: (doctor) => mutate((d) => ({ ...d, doctor })),
    upsertPatient: (p) =>
      mutate((d) => {
        const exists = d.patients.some((x) => x.id === p.id);
        return { ...d, patients: exists ? d.patients.map((x) => (x.id === p.id ? p : x)) : [p, ...d.patients] };
      }),
    deletePatient: (id) =>
      mutate((d) => ({
        ...d,
        patients: d.patients.filter((p) => p.id !== id),
        consultations: d.consultations.filter((c) => c.patientId !== id),
        appointments: d.appointments.map((a) => (a.patientId === id ? { ...a, patientId: undefined } : a)),
      })),
    addConsultation: (c) => mutate((d) => ({ ...d, consultations: [c, ...d.consultations] })),
    addAppointment: (a) => mutate((d) => ({ ...d, appointments: [...d.appointments, a] })),
    setAppointmentStatus: (id, s) => mutate((d) => ({ ...d, appointments: d.appointments.map((a) => (a.id === id ? { ...a, status: s } : a)) })),
    deleteAppointment: (id) => mutate((d) => ({ ...d, appointments: d.appointments.filter((a) => a.id !== id) })),
    replaceAll: (next) => setData(next),
    resetDemo: () => setData(buildDemoData()),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
};

export function usePro(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('usePro outside ProStoreProvider');
  return s;
}
