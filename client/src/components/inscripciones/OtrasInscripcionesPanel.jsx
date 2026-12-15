import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Edit3, ExternalLink, Mail, MessageCircle, Phone, RefreshCw, Search, SearchX, Trash2 } from 'lucide-react';
import { API_BASE, BASE_PATH } from '../../config';
import Hoja from '../ui/Hoja';
import EditarOtraInscripcion from './EditarOtraInscripcion';

// Otras inscripciones: Aquagym y Colonias para personas con discapacidad (formulario /inscripcion2).
// Solo datos personales, sin ficha médica: es para llevar el conteo y tener los datos de contacto.

const POR_PAGINA = 40;
const ACTIVIDADES = [
  { id: 'aquagym', label: 'Aquagym' },
  { id: 'discapacidad', label: 'Colonias (discapacidades)' }
];
const SEXO = { M: 'Masculino', F: 'Femenino', X: 'X' };

const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function fechaHora(s) {
  const d = s ? new Date(String(s).replace(' ', 'T')) : null;
  if (!d || Number.isNaN(d.getTime())) return { fecha: '—', hora: '' };
  return {
    fecha: d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hora: d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  };
}

function edad(fecha) {
  if (!fecha) return null;
  const n = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(n.getTime())) return null;
  const hoy = new Date();
  let e = hoy.getFullYear() - n.getFullYear();
  const m = hoy.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) e--;
  return e;
}

function nacimiento(fecha) {
  const [a, m, d] = String(fecha || '').split('-');
  return a && m && d ? `${d}/${m}/${a}` : '—';
}

function contacto(i) {
  const tel = String(i.telefono || '').replace(/\D/g, '');
  return {
    tel: tel ? `tel:${tel}` : null,
    wa: tel ? `https://wa.me/${tel.startsWith('54') ? tel : `549${tel}`}` : null,
    mail: i.email ? `mailto:${i.email}` : null
  };
}

function Institucion({ i }) {
  if (i.actividad !== 'discapacidad') return null;
  return (
    <div className="insc-sub">{i.viene_institucion ? `Institución: ${i.institucion || 'sin nombre'}` : 'No viene de una institución'}</div>
  );
}

export default function OtrasInscripcionesPanel({ authFetch, colonias, isMobileView, esAdmin, onUnauthorized }) {
  const reduceMotion = useReducedMotion();
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [actividad, setActividad] = useState('todas');
  const [sede, setSede] = useState('todas');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [borrando, setBorrando] = useState(null);
  const [editando, setEditando] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch(`${API_BASE}/otras-inscripciones`);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'No se pudieron cargar las inscripciones.');
      setLista(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err?.code === 'UNAUTHORIZED') return onUnauthorized?.();
      setError(err.message || 'No se pudieron cargar las inscripciones.');
    } finally {
      setCargando(false);
    }
  }, [authFetch, onUnauthorized]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const sedes = useMemo(() => {
    const m = new Map();
    lista.forEach((i) => m.set(String(i.colonia_id), i.colonia_nombre || `Sede ${i.colonia_id}`));
    return [...m.entries()].map(([id, nombre]) => ({ id, nombre }));
  }, [lista]);

  const resumen = useMemo(() => {
    const porActividad = Object.fromEntries(ACTIVIDADES.map((a) => [a.id, 0]));
    const porSede = {};
    lista.forEach((i) => {
      porActividad[i.actividad] = (porActividad[i.actividad] || 0) + 1;
      const s = i.colonia_nombre || `Sede ${i.colonia_id}`;
      porSede[s] = (porSede[s] || 0) + 1;
    });
    return { total: lista.length, porActividad, porSede };
  }, [lista]);

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return lista.filter((i) => {
      if (actividad !== 'todas' && i.actividad !== actividad) return false;
      if (sede !== 'todas' && String(i.colonia_id) !== sede) return false;
      if (!q) return true;
      return [`${i.apellido} ${i.nombre}`, i.dni, i.telefono, i.email, i.institucion].some((v) => normalizar(v).includes(q));
    });
  }, [lista, busqueda, actividad, sede]);

  useEffect(() => setLimite(POR_PAGINA), [busqueda, actividad, sede]);
  const visibles = filtradas.slice(0, limite);

  const borrar = async (i) => {
    if (!window.confirm(`¿Borrar la inscripción de ${i.apellido}, ${i.nombre} a ${i.actividad_nombre}? No se puede deshacer.`)) return;
    setBorrando(i.id);
    try {
      const res = await authFetch(`${API_BASE}/otras-inscripciones/${i.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'No se pudo borrar la inscripción.');
      setLista((l) => l.filter((x) => x.id !== i.id));
    } catch (err) {
      if (err?.code === 'UNAUTHORIZED') return onUnauthorized?.();
      window.alert(err.message || 'No se pudo borrar la inscripción.');
    } finally {
      setBorrando(null);
    }
  };

  // Devuelve el mensaje de error para mostrarlo dentro del formulario
  const guardarEdicion = async (payload) => {
    try {
      const res = await authFetch(`${API_BASE}/otras-inscripciones/${editando.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return data?.error || 'No se pudieron guardar los cambios.';
      setLista((l) => l.map((x) => (x.id === data.id ? data : x)));
      setEditando(null);
      return null;
    } catch (err) {
      if (err?.code === 'UNAUTHORIZED') {
        onUnauthorized?.();
        return null;
      }
      return 'No se pudieron guardar los cambios. Probá de nuevo.';
    }
  };

  // Botones de contacto, editar y borrar, con el mismo estilo que en Fichas médicas
  const Acciones = ({ i }) => {
    const c = contacto(i);
    const quien = `${i.nombre} ${i.apellido}`;
    return (
      <span className="insc-acciones">
        {c.tel && (
          <a className="tool-btn call" href={c.tel} aria-label={`Llamar a ${quien}`} title="Llamar">
            <Phone size={18} />
          </a>
        )}
        {c.wa && (
          <a className="tool-btn wa" href={c.wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${quien}`} title="WhatsApp">
            <MessageCircle size={18} />
          </a>
        )}
        {c.mail && (
          <a className="tool-btn" href={c.mail} aria-label={`Escribir un correo a ${quien}`} title="Correo">
            <Mail size={18} />
          </a>
        )}
        {esAdmin && (
          <button
            type="button"
            className="tool-btn"
            onClick={() => setEditando(i)}
            aria-label={`Editar la inscripción de ${i.apellido}, ${i.nombre}`}
            title="Editar inscripción"
          >
            <Edit3 size={18} />
          </button>
        )}
        {esAdmin && (
          <button
            type="button"
            className="tool-btn danger"
            onClick={() => borrar(i)}
            disabled={borrando === i.id}
            aria-label={`Borrar la inscripción de ${i.apellido}, ${i.nombre}`}
            title="Borrar inscripción"
          >
            <Trash2 size={18} />
          </button>
        )}
      </span>
    );
  };

  return (
    <div className="stats insc">
      <section className="hero-banner stats-banner" aria-label="Resumen de otras inscripciones" style={{ marginBottom: 0 }}>
        <p style={{ marginTop: 0, opacity: 0.92 }}>Inscriptos en total</p>
        <motion.div
          key={resumen.total}
          className="insc-total"
          initial={reduceMotion ? false : { scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {cargando && lista.length === 0 ? '…' : resumen.total}
        </motion.div>
        <div className="insc-kpis">
          {ACTIVIDADES.map((a) => (
            <div key={a.id}>
              <b>{resumen.porActividad[a.id] || 0}</b> {a.label}
            </div>
          ))}
          {Object.entries(resumen.porSede).map(([s, n]) => (
            <div key={s}>
              <b>{n}</b> en {s}
            </div>
          ))}
        </div>
      </section>

      <section className="stats-card" aria-labelledby="otras-lista-h" style={{ padding: isMobileView ? '18px 14px' : undefined }}>
        <div className="insc-lista-head" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h3 id="otras-lista-h">
            Quiénes se inscribieron <span className="insc-count">{filtradas.length}</span>
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="md3-btn md3-btn-tonal" onClick={cargar} disabled={cargando}>
              <RefreshCw size={18} className={cargando ? 'spin' : undefined} /> Actualizar
            </button>
            <a className="md3-btn md3-btn-outlined" href={`${BASE_PATH}/inscripcion2`} target="_blank" rel="noreferrer">
              <ExternalLink size={18} /> Abrir el formulario
            </a>
          </div>
        </div>
        <p className="stats-note">Aquagym y Colonias para personas con discapacidad. Estas personas no tienen ficha médica.</p>

        <div className="insc-filtros">
          <label className="insc-buscar">
            <Search size={18} />
            <input
              type="search"
              placeholder="Buscar nombre, DNI, teléfono o institución"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar en otras inscripciones"
            />
          </label>
          <select className="md3-select insc-select" value={actividad} onChange={(e) => setActividad(e.target.value)} aria-label="Filtrar por actividad">
            <option value="todas">Todas las actividades</option>
            {ACTIVIDADES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <select className="md3-select insc-select" value={sede} onChange={(e) => setSede(e.target.value)} aria-label="Filtrar por sede">
            <option value="todas">Todas las sedes</option>
            {sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <div className="notice danger" role="alert" style={{ marginTop: 14 }}>
            <AlertCircle size={20} /> {error}
          </div>
        ) : cargando && lista.length === 0 ? (
          <div className="skeleton" style={{ height: 240, marginTop: 14 }} />
        ) : filtradas.length === 0 ? (
          <div className="insc-vacio">
            <SearchX size={28} />
            <p>{lista.length === 0 ? 'Todavía no hay inscriptos.' : 'No hay inscripciones que coincidan con la búsqueda.'}</p>
          </div>
        ) : isMobileView ? (
          <ul className="insc-cards">
            {visibles.map((i) => {
              const fh = fechaHora(i.fecha_inscripcion);
              const e = edad(i.fecha_nacimiento);
              return (
                <li key={i.id} className="insc-card">
                  <div className="insc-card-top">
                    <span className="insc-when">
                      {fh.fecha} · {fh.hora}
                    </span>
                    <span className="insc-estado is-ok">{i.actividad_nombre}</span>
                  </div>
                  <span className="insc-nombre" style={{ cursor: 'default' }}>
                    {i.apellido}, {i.nombre}
                  </span>
                  <div className="insc-sub">
                    DNI {i.dni}
                    {e !== null ? ` · ${e} años` : ''}
                    {SEXO[i.sexo] ? ` · ${SEXO[i.sexo]}` : ''} · {i.colonia_nombre}
                  </div>
                  <div className="insc-sub">{i.domicilio}</div>
                  <Institucion i={i} />
                  <div className="insc-card-tutor">
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      {i.telefono}
                      <div className="insc-sub">{i.email}</div>
                    </span>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <Acciones i={i} />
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
                  <th>Persona</th>
                  <th>Actividad</th>
                  <th>Sede</th>
                  <th>Contacto</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((i) => {
                  const fh = fechaHora(i.fecha_inscripcion);
                  const e = edad(i.fecha_nacimiento);
                  return (
                    <tr key={i.id}>
                      <td>
                        <b>{fh.fecha}</b>
                        <div className="insc-sub">{fh.hora} h</div>
                      </td>
                      <td>
                        <b>
                          {i.apellido}, {i.nombre}
                        </b>
                        <div className="insc-sub">
                          DNI {i.dni} · Nac. {nacimiento(i.fecha_nacimiento)}
                          {e !== null ? ` (${e} años)` : ''}
                          {SEXO[i.sexo] ? ` · ${SEXO[i.sexo]}` : ''}
                        </div>
                        <div className="insc-sub">{i.domicilio}</div>
                      </td>
                      <td>
                        {i.actividad_nombre}
                        <Institucion i={i} />
                      </td>
                      <td>{i.colonia_nombre}</td>
                      <td>
                        {i.telefono}
                        <div className="insc-sub" style={{ overflowWrap: 'anywhere' }}>
                          {i.email}
                        </div>
                      </td>
                      <td>
                        <Acciones i={i} />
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

      <Hoja open={Boolean(editando)} onClose={() => setEditando(null)} isMobile={isMobileView} maxWidth={640}>
        {editando && (
          <EditarOtraInscripcion
            key={editando.id}
            item={editando}
            actividades={ACTIVIDADES}
            colonias={colonias}
            onCancel={() => setEditando(null)}
            onSave={guardarEdicion}
          />
        )}
      </Hoja>
    </div>
  );
}
