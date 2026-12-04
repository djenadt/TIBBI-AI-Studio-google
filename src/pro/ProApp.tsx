import React, { useEffect, useState } from 'react';
import { CalendarDays, Inbox, Lock, Settings, Sun, Users } from 'lucide-react';
import { ProStoreProvider, usePro } from './store';
import { TodayView } from './views/TodayView';
import { PatientsView } from './views/PatientsView';
import { PatientView } from './views/PatientView';
import { AgendaView } from './views/AgendaView';
import { ImportView } from './views/ImportView';
import { SettingsView } from './views/SettingsView';
import type { Go, TabId } from './views/ui';

const NAV: { id: TabId; label: string; short: string; Icon: typeof Sun }[] = [
  { id: 'today', label: 'Aujourd’hui', short: 'Jour', Icon: Sun },
  { id: 'patients', label: 'Patients', short: 'Patients', Icon: Users },
  { id: 'agenda', label: 'Agenda', short: 'Agenda', Icon: CalendarDays },
  { id: 'import', label: 'Recevoir TIBBI', short: 'Recevoir', Icon: Inbox },
  { id: 'settings', label: 'Réglages', short: 'Réglages', Icon: Settings },
];

const HASH_TABS: TabId[] = ['today', 'patients', 'agenda', 'import'];

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex w-9 h-9 rounded-xl bg-brand text-brand-ink items-center justify-center font-black" aria-hidden>+</span>
      <span className="title text-[20px]">TIBBI <span className="text-brand">Pro</span></span>
    </div>
  );
}

function LockScreen() {
  const { unlock } = usePro();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="min-h-full grid place-items-center gutter py-10 bg-surface">
      <form className="card p-6 w-full max-w-sm grid gap-4" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await unlock(pin);
        setBusy(false);
        if (!ok) { setErr('PIN incorrect.'); setPin(''); }
      }}>
        <Logo />
        <div>
          <h1 className="title text-[26px]">Cabinet verrouillé</h1>
          <p className="text-muted text-[14px]">Les dossiers sont chiffrés sur cet appareil.</p>
        </div>
        <label className="label" htmlFor="unlock-pin">Code PIN</label>
        <input id="unlock-pin" className="field mono !text-[24px] tracking-[0.4em] text-center" type="password" inputMode="numeric" autoFocus autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        {err && <p className="text-alert font-semibold" role="alert">{err}</p>}
        <button className="btn btn-primary" disabled={busy || pin.length < 4}><Lock className="w-4 h-4" aria-hidden /> {busy ? 'Déverrouillage…' : 'Déverrouiller'}</button>
      </form>
    </main>
  );
}

function Shell() {
  const { status, data, hasPin, lock } = usePro();
  const initial = (): TabId => {
    const h = window.location.hash.replace('#', '') as TabId;
    return HASH_TABS.includes(h) ? h : 'today';
  };
  const [view, setView] = useState<{ tab: TabId; patientId?: string; consult?: boolean }>({ tab: initial() });

  useEffect(() => {
    const onHash = () => setView({ tab: initial() });
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go: Go = (to) => {
    setView(to);
    if (HASH_TABS.includes(to.tab)) {
      try { history.replaceState(null, '', `#${to.tab}`); } catch { /* sandboxed */ }
    }
    document.getElementById('main')?.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  if (status === 'loading') return <div className="p-8 text-muted">Chargement…</div>;
  if (status === 'locked') return <LockScreen />;

  const activeNav = view.tab === 'patient' ? 'patients' : view.tab;

  return (
    <div className="min-h-full lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="hidden lg:flex flex-col gap-1 p-4 border-e border-line bg-surface sticky top-0 h-screen">
        <div className="px-2 pb-5 pt-1"><Logo /></div>
        {NAV.map(({ id, label, Icon }) => (
          <button key={id} className="tab" aria-current={activeNav === id ? 'page' : undefined} onClick={() => go({ tab: id })}>
            <Icon className="w-5 h-5" aria-hidden /> {label}
          </button>
        ))}
        <div className="mt-auto grid gap-2 px-2">
          {hasPin && <button className="btn btn-ghost" onClick={lock}><Lock className="w-4 h-4" aria-hidden /> Verrouiller</button>}
          <p className="text-[13px] text-muted">Dr {data.doctor.fullName}<br />{data.doctor.specialty}</p>
          <p className="text-[12px] text-muted">Données stockées sur cet appareil uniquement.{hasPin ? ' Chiffrées.' : ''}</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="lg:hidden flex items-center justify-between gutter py-3 border-b border-line bg-bg sticky top-0 z-10" style={{ paddingTop: 'calc(12px + env(safe-area-inset-top, 0px))' }}>
          <Logo />
          {hasPin && <button className="btn btn-ghost !px-3" onClick={lock} aria-label="Verrouiller"><Lock className="w-4 h-4" aria-hidden /></button>}
        </header>

        <main id="main" className="gutter py-6 pb-28 lg:pb-10 max-w-[1240px]">
          {view.tab === 'today' && <TodayView go={go} />}
          {view.tab === 'patients' && <PatientsView go={go} />}
          {view.tab === 'patient' && view.patientId && <PatientView key={`${view.patientId}-${view.consult ? 1 : 0}`} go={go} patientId={view.patientId} consult={!!view.consult} />}
          {view.tab === 'agenda' && <AgendaView go={go} />}
          {view.tab === 'import' && <ImportView go={go} />}
          {view.tab === 'settings' && <SettingsView />}
          <p className="text-muted text-[12px] mt-10">Patients, médecin et cabinet affichés au départ sont fictifs (démonstration).</p>
        </main>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-10 bg-bg border-t border-line grid grid-cols-5 bottom-bar" aria-label="Navigation">
          {NAV.map(({ id, short, Icon }) => (
            <button key={id} onClick={() => go({ tab: id })} aria-current={activeNav === id ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 py-2 text-[12px] font-semibold cursor-pointer ${activeNav === id ? 'text-brand' : 'text-muted'}`}>
              <Icon className="w-5 h-5" aria-hidden /> {short}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default function ProApp() {
  return (
    <ProStoreProvider>
      <Shell />
    </ProStoreProvider>
  );
}
