import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import './shifts.css';

type Shift = { day: string; paidQuoteCount?: number; enteredAt: string; lunchStartedAt?: string; lunchEndedAt?: string; exitedAt?: string; active?: boolean };
type RecordRow = Shift & { _id: string; name: string; cedula: string; email: string; observation?: string };
type Report = { today: string; day: string; rows: RecordRow[] };
const clock = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' });
const time = (stamp: string) => clock.format(new Date(stamp));

async function api(path: string, body?: object) {
  const response = await fetch('/api/shifts/' + path, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo consultar la jornada.');
  return data;
}
const message = (error: unknown) => error instanceof Error ? error.message : 'No hay conexión con el servidor.';

const atLunch = (shift: Shift) => !!shift.lunchStartedAt && !shift.lunchEndedAt;

function ShiftReport() {
  const [day, setDay] = useState('');
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState('');
  const [notice, setNotice] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    let busy = false;
    setReport(null);
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const data = await api('report' + (day ? '?day=' + day : ''));
        if (live) { setReport(data); setError(''); }
      } catch (e) { if (live) setError(message(e)); }
      finally { busy = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { live = false; clearInterval(timer); };
  }, [day, revision]);

  async function reopen(row: RecordRow) {
    if (!window.confirm(`¿Reabrir la jornada de ${row.name} para que pueda seguir trabajando?`)) return;
    setPending(row._id);
    setNotice('');
    setError('');
    try {
      await api(row._id + '/reopen', { exitedAt: row.exitedAt });
      setNotice(`Jornada de ${row.name} reabierta.`);
    } catch (e) {
      setNotice(message(e));
    } finally {
      setReport(null);
      setRevision(v => v + 1);
      setPending('');
    }
  }
  return <section className="wd-shift">
    <h2>Jornadas de asesores</h2>
    <label>Fecha del registro <input type="date" value={day || report?.day || ''} onChange={e => setDay(e.target.value)} /></label>
    <button onClick={() => setDay('')}>Hoy</button>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {report && <>
      {report.day === report.today && <p><strong>En labor ahora</strong> · {report.rows.filter(row => row.active && !atLunch(row)).map(row => row.name).join(', ') || 'Ningún asesor'}</p>}
      {report.rows.length ? <div className="wd-shift-scroll"><table><caption>Registro del {report.day} · Hora de Colombia</caption>
        <thead><tr>{['Nombre', 'Cédula', 'Correo', 'Entrada', 'Salida a almorzar', 'Regreso del almuerzo', 'Salida de jornada', 'Cotizaciones pagadas', 'Observación'].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{report.rows.map(row => <tr key={row._id}><td>{row.name}</td><td>{row.cedula}</td><td>{row.email}</td><td>{time(row.enteredAt)}</td><td>{row.lunchStartedAt ? time(row.lunchStartedAt) : '—'}</td><td>{row.lunchEndedAt ? time(row.lunchEndedAt) : '—'}</td><td>{row.exitedAt ? time(row.exitedAt) : row.active ? (atLunch(row) ? 'En almuerzo' : 'En labor') : 'Sin registrar'}
          {report.day === report.today && row.exitedAt && !row.active && <button disabled={!!pending} onClick={() => void reopen(row)}>
            {pending === row._id ? 'Reabriendo…' : 'Reabrir jornada'}
          </button>}
        </td><td>{row.paidQuoteCount ?? (row.day === report.today ? 0 : '—')}</td><td>{row.observation || '—'}</td></tr>)}</tbody>
      </table></div> : <p>Sin registros para esta fecha.</p>}
    </>}
  </section>;
}

type Props = { role: 'admin' | 'advisor'; load: (role: 'admin' | 'advisor') => Promise<void>; children: ReactNode };

function AdvisorShift({ load, children }: Omit<Props, 'role'>) {
  const [shift, setShift] = useState<Shift | null>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [exitForm, setExitForm] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    const token = ++generation.current;
    let readyDay = '';
    let checking = false;
    async function check() {
      if (checking) return;
      checking = true;
      try {
        const { shift: next } = await api('mine') as { shift: Shift | null };
        if (generation.current !== token) return;
        if (next?.active && readyDay !== next.day) await load('advisor');
        if (generation.current !== token) return;
        readyDay = next?.active ? next.day : '';
        setShift(next);
      } catch (e) {
        if (generation.current === token) { readyDay = ''; setShift(undefined); setError(message(e)); }
      } finally { checking = false; }
    }
    void check();
    const timer = window.setInterval(check, 10000);
    window.addEventListener('focus', check);
    return () => { generation.current++; clearInterval(timer); window.removeEventListener('focus', check); };
  }, [load, version]);

  async function register(path: string, body: object = {}) {
    setBusy(true);
    setError('');
    try {
      await api(path, body);
      setExitForm(false);
    } catch (e) { setError(message(e)); }
    finally {
      generation.current++;
      setShift(undefined);
      setVersion(v => v + 1);
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void register(shift?.active ? 'exit' : 'entry', Object.fromEntries(new FormData(event.currentTarget)));
  }
  return <>
    <section className="wd-shift">
      {error && <p role="alert">{error}</p>}
      {shift && <p>Cotizaciones que completaste con pago total hoy: <strong>{shift.paidQuoteCount ?? 0}</strong></p>}
      {shift === undefined ? <p>Consultando tu jornada…</p> : shift?.active ? <>
        <strong>Entrada de jornada a las {time(shift.enteredAt)}</strong>
        {shift.lunchStartedAt && <p>Salida a almorzar a las {time(shift.lunchStartedAt)}{shift.lunchEndedAt && <> · Regreso a las {time(shift.lunchEndedAt)}</>}</p>}
        {!shift.lunchEndedAt && <button disabled={busy} onClick={() => void register(atLunch(shift) ? 'lunch/end' : 'lunch/start')}>
          {atLunch(shift) ? 'Registrar regreso del almuerzo' : 'Registrar salida a almorzar'}
        </button>}
        <button disabled={busy} onClick={() => setExitForm(!exitForm)}>{exitForm ? 'Cancelar' : 'Registrar salida de jornada'}</button>
        {exitForm && <form onSubmit={submit}><label>Observación (opcional)<textarea name="observation" maxLength={2000} /></label><button disabled={busy}>Confirmar salida</button></form>}
      </> : shift?.exitedAt ? <p>Jornada finalizada. Registraste tu salida a las {time(shift.exitedAt)}.</p> :
        <form onSubmit={submit}><h1>Registra tu entrada</h1><p>Completa tus datos para empezar a trabajar.</p>
          <label>Nombre completo<input name="name" autoComplete="name" maxLength={120} required /></label>
          <label>Cédula<input name="cedula" inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15} required /></label>
          <button disabled={busy}>Registrar entrada</button>
        </form>}
    </section>
    {shift?.active && children}
  </>;
}

export default function Shifts({ role, children, load }: Props) {
  const [showReport, setShowReport] = useState(false);
  if (role === 'advisor') return <AdvisorShift load={load}>{children}</AdvisorShift>;
  return <><div className="wd-shift"><button aria-expanded={showReport} onClick={() => setShowReport(!showReport)}>{showReport ? 'Volver al panel' : 'Ver jornadas de asesores'}</button></div>
    {showReport ? <ShiftReport /> : children}</>;
}
