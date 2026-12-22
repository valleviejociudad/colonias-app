import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CalendarClock, Eye, ExternalLink, Loader2, MessageCircle, Phone, Search, SearchX, Timer, Users } from 'lucide-react';
import { API_BASE, BASE_PATH } from '../../config';
import { instanteApertura } from '../../pages/public/CuentaRegresivaPage';
import { OPCIONES_COLONIA } from '../../pages/public/ElegirColoniaPage';

const POR_PAGINA = 40;

// "2026-12-14 09:31:05" (hora de Argentina) → Date
const aFecha = (s) => (s ? new Date(String(s).replace(' ', 'T')) : null);
const claveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function fechaHora(s) {
  const d = aFecha(s);
  if (!d || Number.isNaN(d.getTime())) return { fecha: '—', hora: '' };
  return {
    fecha: d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hora: d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  };
}

// Colonia, sede y turno sin repetir la sede cuando se llama igual que la colonia
const lugar = (i) =>
  [i.colonia_nombre, normalizar(i.colonia_sede) !== normalizar(i.colonia_nombre) ? i.colonia_sede : null, i.colonia_turno].filter(Boolean);

const SEXO = { M: 'Nene', F: 'Nena' };

function contacto(item) {
  const tel = String(item.padre_telefono || '').replace(/\D/g, '');
  const wa = String(item.padre_whatsapp || item.padre_telefono || '').replace(/\D/g, '');
  return { tel: tel ? `tel:${tel}` : null, wa: wa ? `https://wa.me/${wa.startsWith('54') ? wa : `549${wa}`}` : null };
}

function EstadoChip({ estado }) {
  const e = String(estado || 'activo').toLowerCase();
  const ok = e === 'activo';
  return <span className={`insc-estado${ok ? ' is-ok' : ''}`}>{ok ? 'Activa' : e.charAt(0).toUpperCase() + e.slice(1)}</span>;
}

/* ---------- Switch de la cuenta regresiva ---------- */

function TarjetaApertura({ authFetch, onUnauthorized }) {
  const [apertura, setApertura] = useState(null);
  const [fecha, setFecha] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/apertura`)
      .then((r) => r.json())
      .then((d) => {
        setApertura(d);
        setFecha(d.fecha_apertura || '');
      })
      .catch(() => setError('No se pudo leer el estado del formulario.'));
  }, []);

  const guardar = async (cambios, mensaje) => {
    setGuardando(true);
    setError(null);
    setOk(null);
    try {
      const res = await authFetch(`${API_BASE}/apertura`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios)
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'No se pudo guardar el cambio.');
      setApertura(data);
      setFecha(data.fecha_apertura || '');
      setOk(mensaje);
    } catch (err) {
      if (err?.code === 'UNAUTHORIZED') return onUnauthorized();
      setError(err.message || 'No se pudo guardar el cambio.');
    } finally {
      setGuardando(false);
    }
  };

  const alternar = () => {
    const prender = !apertura.cuenta_regresiva;
    if (prender && !window.confirm('Las familias van a dejar de ver el formulario y van a ver la cuenta regresiva. ¿Seguimos?')) return;
    guardar(
      { cuenta_regresiva: prender },
      prender ? 'Listo: el link ahora muestra la cuenta regresiva.' : 'Listo: el formulario de inscripción está abierto.'
    );
  };

  if (!apertura) {
    return error ? (
      <div className="notice danger" role="alert">
        <AlertCircle size={20} /> {error}
      </div>
    ) : (
      <div className="skeleton" style={{ height: 180 }} />
    );
  }

  const activa = apertura.cuenta_regresiva;
  const terminada = activa && instanteApertura(apertura.fecha_apertura) <= Date.now();
  const fechaCambiada = fecha && fecha !== apertura.fecha_apertura;

  return (
    <section className="stats-card insc-apertura" aria-labelledby="insc-apertura-h">
      <div className="insc-apertura-head">
        <span className={`insc-apertura-icon${activa ? ' is-on' : ''}`}>
          <Timer size={22} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 id="insc-apertura-h">Cuenta regresiva</h3>
          <p className="stats-note" style={{ marginTop: 2 }}>
            {activa
              ? 'El formulario está oculto. Las familias ven "Las inscripciones comenzarán en..."'
              : 'El formulario de inscripción está abierto para las familias.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={activa}
          aria-label="Mostrar la cuenta regresiva en lugar del formulario"
          className={`insc-switch${activa ? ' is-on' : ''}`}
          onClick={alternar}
          disabled={guardando}
        >
          <motion.span className="insc-switch-thumb" layout transition={{ type: 'spring', stiffness: 520, damping: 32 }}>
            {guardando && <Loader2 size={14} className="spin" />}
          </motion.span>
        </button>
      </div>

      {terminada && (
        <div className="notice warn" role="status" style={{ marginTop: 14 }}>
          <AlertCircle size={20} />
          <span>La cuenta regresiva ya llegó a cero. Apagá el switch para abrir el formulario.</span>
        </div>
      )}

      <div className="insc-apertura-row">
        <div className="md3-field" style={{ margin: 0, flex: '1 1 220px' }}>
          <label className="md3-label" htmlFor="insc-fecha" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CalendarClock size={16} style={{ flexShrink: 0 }} />
            Inicio de las inscripciones (hora de Argentina)
          </label>
          <input id="insc-fecha" type="datetime-local" className="md3-input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        {fechaCambiada && (
          <button
            type="button"
            className="md3-btn md3-btn-filled"
            disabled={guardando}
            onClick={() => guardar({ fecha_apertura: fecha }, 'Listo: se guardó la nueva fecha de inicio.')}
          >
            Guardar fecha
          </button>
        )}
      </div>

      <div className="insc-apertura-actions">
        <a className="md3-btn md3-btn-tonal" href={`${BASE_PATH}/inscripcion?vista=cuenta`} target="_blank" rel="noreferrer">
          <Eye size={18} /> Ver la cuenta regresiva
        </a>
        <a className="md3-btn md3-btn-outlined" href={`${BASE_PATH}/inscripcion`} target="_blank" rel="noreferrer">
          <ExternalLink size={18} /> Abrir el link de inscripción
        </a>
      </div>
      <p className="stats-note" style={{ marginTop: 10 }}>
        Con la sesión iniciada vos y el equipo siguen viendo el formulario, para poder cargar fichas.
      </p>

      {error && (
        <div className="notice danger" role="alert" style={{ marginTop: 12 }}>
          <AlertCircle size={20} /> {error}
        </div>
      )}
      {ok && (
        <div className="notice ok" role="status" style={{ marginTop: 12 }}>
          {ok}
        </div>
      )}
    </section>
  );
}

/* ---------- Cupos: activar o desactivar cada inscripción ---------- */

function TarjetaCupos({ authFetch, onUnauthorized }) {
  const [llenos, setLlenos] = useState(null);
  const [guardando, setGuardando] = useState(null);
  const [error, setError] = useState(null);
  const [ok, setOk] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/apertura`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setLlenos(d.cupos_llenos || []))
      .catch(() => setError('No se pudo leer el estado de las inscripciones.'));
  }, []);

  const alternar = async ({ id, titulo }) => {
    const llenar = !llenos.includes(id);
    if (llenar && !window.confirm(`Las familias van a ver el cartel "Cupo lleno" en "${titulo}" y no se van a poder inscribir. ¿Seguimos?`)) return;
    setGuardando(id);
    setError(null);
    setOk(null);
    try {
      const res = await authFetch(`${API_BASE}/apertura`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cupo_lleno: { [id]: llenar } })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || 'No se pudo guardar el cambio.');
      setLlenos(data.cupos_llenos);
      setOk(llenar ? `Listo: "${titulo}" ahora muestra el cartel "Cupo lleno".` : `Listo: "${titulo}" vuelve a recibir inscripciones.`);
    } catch (err) {
      if (err?.code === 'UNAUTHORIZED') return onUnauthorized();
      setError(err.message || 'No se pudo guardar el cambio.');
    } finally {
      setGuardando(null);
    }
  };

  return (
    <section className="stats-card" aria-labelledby="insc-cupos-h">
      <div className="insc-apertura-head">
        <span className="insc-apertura-icon">
          <Users size={22} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 id="insc-cupos-h">Cupos</h3>
          <p className="stats-note" style={{ marginTop: 2 }}>
            Desactivá una inscripción cuando se llene. Sigue a la vista, con el cartel "Cupo lleno".
          </p>
        </div>
      </div>

      {llenos ? (
        <ul className="insc-cupos">
          {OPCIONES_COLONIA.map((o) => {
            const activa = !llenos.includes(o.id);
            return (
              <li key={o.id}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong>{o.titulo}</strong>
                  <span className={`insc-cupo-estado${activa ? '' : ' is-lleno'}`}>{activa ? 'Recibe inscripciones' : 'Cupo lleno'}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={activa}
                  aria-label={`Recibir inscripciones: ${o.titulo}`}
                  className={`insc-switch is-cupo${activa ? ' is-on' : ''}`}
                  onClick={() => alternar(o)}
                  disabled={guardando !== null}
                >
                  <motion.span className="insc-switch-thumb" layout transition={{ type: 'spring', stiffness: 520, damping: 32 }}>
                    {guardando === o.id && <Loader2 size={14} className="spin" />}
                  </motion.span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        !error && <div className="skeleton" style={{ height: 170, marginTop: 16 }} />
      )}

      <p className="stats-note" style={{ marginTop: 10 }}>
        Con la sesión iniciada vos y el equipo pueden seguir cargando gente aunque el cupo esté lleno.
      </p>

      {error && (
        <div className="notice danger" role="alert" style={{ marginTop: 12 }}>
          <AlertCircle size={20} /> {error}
        </div>
      )}
      {ok && (
        <div className="notice ok" role="status" style={{ marginTop: 12 }}>
          {ok}
        </div>
      )}
    </section>
  );
}

/* ---------- Panel ---------- */

export default function InscripcionesPanel({
  inscripciones,
  colonias,
  loading,
  isMobileView,
  authFetch,
  onUnauthorized,
  onSelectFicha,
  puedeCambiarApertura = false
}) {
  const reduceMotion = useReducedMotion();
  const [busqueda, setBusqueda] = useState('');
  const [colonia, setColonia] = useState('todas');
  const [limite, setLimite] = useState(POR_PAGINA);

  const ordenadas = useMemo(
    () =>
      [...inscripciones].sort((a, b) => {
        const da = aFecha(a.fecha_inscripcion)?.getTime() || 0;
        const db = aFecha(b.fecha_inscripcion)?.getTime() || 0;
        return db - da || b.id - a.id;
      }),
    [inscripciones]
  );

  const resumen = useMemo(() => {
    const hoy = new Date();
    const claveHoy = claveDia(hoy);
    const hace7 = new Date(hoy);
    hace7.setHours(0, 0, 0, 0);
    hace7.setDate(hace7.getDate() - 6);
    const porDia = {};
    let deHoy = 0;
    let semana = 0;
    ordenadas.forEach((i) => {
      const d = aFecha(i.fecha_inscripcion);
      if (!d || Number.isNaN(d.getTime())) return;
      const k = claveDia(d);
      porDia[k] = (porDia[k] || 0) + 1;
      if (k === claveHoy) deHoy++;
      if (d >= hace7) semana++;
    });
    const dias = Array.from({ length: 14 }, (_, n) => {
      const d = new Date(hoy);
      d.setDate(d.getDate() - (13 - n));
      const k = claveDia(d);
      return { k, d, n: porDia[k] || 0, hoy: k === claveHoy };
    });
    const max = Math.max(1, ...dias.map((x) => x.n));
    return { total: ordenadas.length, deHoy, semana, dias, max, ultima: ordenadas[0] };
  }, [ordenadas]);

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return ordenadas.filter((i) => {
      if (colonia !== 'todas' && String(i.colonia_id) !== colonia) return false;
      if (!q) return true;
      return [i.nino_nombre, i.nino_dni, i.padre_nombre, i.nro_ficha, i.padre_telefono].some((v) => normalizar(v).includes(q));
    });
  }, [ordenadas, busqueda, colonia]);

  useEffect(() => setLimite(POR_PAGINA), [busqueda, colonia]);
  const abrir = useCallback((item) => onSelectFicha?.(item), [onSelectFicha]);

  const visibles = filtradas.slice(0, limite);
  const ult = resumen.ultima ? fechaHora(resumen.ultima.fecha_inscripcion) : null;

  return (
    <div className="stats insc">
      <section className="hero-banner stats-banner" aria-label="Resumen de inscripciones" style={{ marginBottom: 0 }}>
        <p style={{ marginTop: 0, opacity: 0.92 }}>Inscriptos en total</p>
        <motion.div
          key={resumen.total}
          className="insc-total"
          initial={reduceMotion ? false : { scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {loading && inscripciones.length === 0 ? '…' : resumen.total}
        </motion.div>
        <div className="insc-kpis">
          <div>
            <b>{resumen.deHoy}</b> hoy
          </div>
          <div>
            <b>{resumen.semana}</b> en los últimos 7 días
          </div>
          {ult && (
            <div>
              Última: <b>{ult.fecha}</b> {ult.hora}
            </div>
          )}
        </div>
      </section>

      <div className={puedeCambiarApertura ? 'stats-two' : undefined}>
        {/* La cuenta regresiva y los cupos quedan solo para administradores */}
        {puedeCambiarApertura && (
          <div className="insc-ajustes">
            <TarjetaApertura authFetch={authFetch} onUnauthorized={onUnauthorized} />
            <TarjetaCupos authFetch={authFetch} onUnauthorized={onUnauthorized} />
          </div>
        )}

        <section className="stats-card" aria-labelledby="insc-dias-h">
          <h3 id="insc-dias-h">Inscripciones por día</h3>
          <p className="stats-note">Últimos 14 días.</p>
          <div className="insc-chart" role="img" aria-label={`Inscripciones por día: ${resumen.dias.map((x) => `${x.d.getDate()}/${x.d.getMonth() + 1}: ${x.n}`).join(', ')}`}>
            {resumen.dias.map((x, idx) => (
              <div key={x.k} className={`insc-col${x.hoy ? ' is-hoy' : ''}`}>
                <span className="insc-col-n">{x.n || ''}</span>
                <div className="insc-col-track">
                  <motion.div
                    className="insc-col-fill"
                    initial={reduceMotion ? false : { height: 0 }}
                    animate={{ height: `${(x.n / resumen.max) * 100}%` }}
                    transition={{ duration: 0.5, delay: idx * 0.025, ease: [0.23, 1, 0.32, 1] }}
                  />
                </div>
                <span className="insc-col-d">{x.hoy ? 'Hoy' : x.d.getDate()}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="stats-card" aria-labelledby="insc-lista-h" style={{ padding: isMobileView ? '18px 14px' : undefined }}>
        <div className="insc-lista-head">
          <h3 id="insc-lista-h">
            Quiénes se inscribieron <span className="insc-count">{filtradas.length}</span>
          </h3>
        </div>
        <div className="insc-filtros">
          <label className="insc-buscar">
            <Search size={18} />
            <input
              type="search"
              placeholder="Buscar nombre, DNI o ficha"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar inscripciones"
            />
          </label>
          <select className="md3-select insc-select" value={colonia} onChange={(e) => setColonia(e.target.value)} aria-label="Filtrar por colonia">
            <option value="todas">Todas las colonias</option>
            {colonias.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        {loading && inscripciones.length === 0 ? (
          <div className="skeleton" style={{ height: 240, marginTop: 14 }} />
        ) : filtradas.length === 0 ? (
          <div className="insc-vacio">
            <SearchX size={28} />
            <p>{inscripciones.length === 0 ? 'Todavía no hay inscriptos.' : 'No hay inscripciones que coincidan con la búsqueda.'}</p>
          </div>
        ) : isMobileView ? (
          <ul className="insc-cards">
            {visibles.map((i) => {
              const fh = fechaHora(i.fecha_inscripcion);
              const c = contacto(i);
              return (
                <li key={i.id} className="insc-card">
                  <div className="insc-card-top">
                    <span className="insc-when">
                      {fh.fecha} · {fh.hora}
                    </span>
                    <EstadoChip estado={i.estado} />
                  </div>
                  <button type="button" className="insc-nombre" onClick={() => abrir(i)}>
                    {i.nino_nombre}
                  </button>
                  <div className="insc-sub">
                    DNI {i.nino_dni} · {i.edad} años{SEXO[i.sexo] ? ` · ${SEXO[i.sexo]}` : ''} · Ficha {i.nro_ficha}
                  </div>
                  <div className="insc-sub">
                    {lugar(i).join(' · ')}
                  </div>
                  <div className="insc-card-tutor">
                    <span>
                      {i.padre_nombre}
                      {i.parentesco ? <span className="insc-par"> ({i.parentesco})</span> : null}
                    </span>
                    <span className="insc-acciones">
                      {c.tel && (
                        <a className="tool-btn" href={c.tel} aria-label={`Llamar a ${i.padre_nombre}`}>
                          <Phone size={18} />
                        </a>
                      )}
                      {c.wa && (
                        <a className="tool-btn" href={c.wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${i.padre_nombre}`}>
                          <MessageCircle size={18} />
                        </a>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="insc-table-wrap">
            <table className="insc-table">
              <thead>
                <tr>
                  <th>Inscripción</th>
                  <th>Nº ficha</th>
                  <th>Niño/a</th>
                  <th>Colonia</th>
                  <th>Tutor</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((i) => {
                  const fh = fechaHora(i.fecha_inscripcion);
                  const c = contacto(i);
                  return (
                    <tr key={i.id}>
                      <td>
                        <b>{fh.fecha}</b>
                        <div className="insc-sub">{fh.hora} h</div>
                      </td>
                      <td className="insc-ficha">{i.nro_ficha}</td>
                      <td>
                        <button type="button" className="insc-nombre" onClick={() => abrir(i)}>
                          {i.nino_nombre}
                        </button>
                        <div className="insc-sub">
                          DNI {i.nino_dni} · {i.edad} años{SEXO[i.sexo] ? ` · ${SEXO[i.sexo]}` : ''}
                        </div>
                      </td>
                      <td>
                        {i.colonia_nombre}
                        <div className="insc-sub">
                          {lugar(i).slice(1).join(' · ')}
                        </div>
                      </td>
                      <td>
                        {i.padre_nombre}
                        {i.parentesco ? <span className="insc-par"> ({i.parentesco})</span> : null}
                        <div className="insc-sub insc-tel">
                          {i.padre_whatsapp || i.padre_telefono}
                          {c.tel && (
                            <a href={c.tel} aria-label={`Llamar a ${i.padre_nombre}`}>
                              <Phone size={15} />
                            </a>
                          )}
                          {c.wa && (
                            <a href={c.wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${i.padre_nombre}`}>
                              <MessageCircle size={15} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td>
                        <EstadoChip estado={i.estado} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtradas.length > limite && (
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <button type="button" className="md3-btn md3-btn-outlined" onClick={() => setLimite((l) => l + POR_PAGINA)}>
              Ver más ({filtradas.length - limite} restantes)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
