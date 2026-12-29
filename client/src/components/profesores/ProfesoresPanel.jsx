import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, ChevronDown, Edit3, FileDown, Loader2, Search, Shuffle, Trash2, UserPlus } from 'lucide-react';
import { API_BASE } from '../../config';
import { descargarArchivo, fechaHoy, slug } from '../../utils/exportarFichas';
import Hoja from '../ui/Hoja';

// Profesores de cada localidad, los chicos que tiene cada uno y su planilla en PDF.

const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const chicos = (n) => `${n} ${n === 1 ? 'chico' : 'chicos'}`;

/** "Mover a": primero los profes del grupo del chico, después el resto de la localidad. */
function ElegirProfe({ nino, profes, onElegir, disabled }) {
  const suyos = profes.filter((p) => nino.grupo && p.grupos.includes(nino.grupo));
  const otros = profes.filter((p) => !suyos.includes(p));
  const opciones = (lista) =>
    lista.map((p) => (
      <option key={p.id} value={p.id}>
        {p.nombre}
      </option>
    ));
  return (
    <select
      className="md3-select prof-select"
      value={nino.profesor_id || ''}
      disabled={disabled}
      onChange={(e) => onElegir(nino, e.target.value ? Number(e.target.value) : null)}
      aria-label={`Profe de ${nino.nombre}`}
    >
      <option value="">Sin profe</option>
      {suyos.length > 0 && <optgroup label="De su grupo">{opciones(suyos)}</optgroup>}
      {otros.length > 0 && <optgroup label={suyos.length ? 'Otros profes' : 'Profes'}>{opciones(otros)}</optgroup>}
    </select>
  );
}

function ListaChicos({ ninos, profes, etiquetas, profe, onElegir, disabled }) {
  return (
    <ul className="prof-chicos">
      {ninos.map((n) => (
        <li key={n.id}>
          <span className="prof-chico-datos">
            <b>{n.nombre}</b>
            <span className="insc-sub">
              {n.edad} años
              {n.grupo ? (!profe || !profe.grupos.includes(n.grupo)) && ` · ${etiquetas[n.grupo]}` : n.sexo ? ' · Edad fuera de los grupos' : ' · Falta si es nena o varón en la ficha'}
            </span>
          </span>
          <ElegirProfe nino={n} profes={profes} onElegir={onElegir} disabled={disabled} />
        </li>
      ))}
    </ul>
  );
}

export default function ProfesoresPanel({ authFetch, colonias, isMobileView, onUnauthorized }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [coloniaElegida, setColoniaElegida] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [abiertos, setAbiertos] = useState([]);
  const [semana, setSemana] = useState(fechaHoy);
  const [form, setForm] = useState(null);
  const [errorForm, setErrorForm] = useState(null);

  // Devuelve los datos nuevos, o null si falló (el mensaje va a donde diga `mostrarError`)
  const pedir = useCallback(
    async (ruta, metodo = 'GET', body, mostrarError = setError) => {
      setOcupado(true);
      mostrarError(null);
      try {
        const res = await authFetch(`${API_BASE}/profesores${ruta}`, { method: metodo, ...(body ? { body: JSON.stringify(body) } : {}) });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) throw new Error(data?.error || 'No se pudo completar. Probá de nuevo.');
        setDatos(data);
        return data;
      } catch (err) {
        if (err?.code === 'UNAUTHORIZED') onUnauthorized?.();
        else mostrarError(err.message || 'No se pudo completar. Probá de nuevo.');
        return null;
      } finally {
        setOcupado(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authFetch]
  );

  useEffect(() => {
    pedir('');
  }, [pedir]);

  const colonia = colonias.find((c) => c.id === coloniaElegida) || colonias[0];
  const etiquetas = useMemo(() => Object.fromEntries((datos?.grupos || []).map((g) => [g.id, g.label])), [datos]);

  const vista = useMemo(() => {
    if (!datos || !colonia) return null;
    const orden = datos.grupos.map((g) => g.id);
    const posicion = (p) => (p.grupos.length ? orden.indexOf(p.grupos[0]) : orden.length);
    const profes = datos.profesores.filter((p) => p.colonia_id === colonia.id).sort((a, b) => posicion(a) - posicion(b));
    const ninos = datos.ninos.filter((n) => n.colonia_id === colonia.id);
    const porProfe = new Map(profes.map((p) => [p.id, []]));
    ninos.forEach((n) => porProfe.get(n.profesor_id)?.push(n));
    const sinProfe = ninos.filter((n) => !n.profesor_id);
    const grupos = datos.grupos.map((g) => ({
      ...g,
      ninos: ninos.filter((n) => n.grupo === g.id).length,
      sinProfe: sinProfe.filter((n) => n.grupo === g.id).length,
      profes: profes.filter((p) => p.grupos.includes(g.id))
    }));
    return { profes, ninos, porProfe, sinProfe, grupos, repartibles: grupos.reduce((s, g) => s + (g.profes.length ? g.sinProfe : 0), 0) };
  }, [datos, colonia]);

  if (!vista) {
    return error ? (
      <div className="notice danger" role="alert">
        <AlertCircle size={20} /> {error}
      </div>
    ) : (
      <div className="skeleton" style={{ height: 320 }} />
    );
  }

  const q = normalizar(busqueda.trim());
  const coincide = (n) => normalizar(n.nombre).includes(q);
  // Al buscar se muestran los profes que coinciden (con todos sus chicos) o los que tienen a ese chico
  const profesVisibles = vista.profes
    .map((p) => {
      const suyos = vista.porProfe.get(p.id);
      const lista = !q || normalizar(p.nombre).includes(q) ? suyos : suyos.filter(coincide);
      return { p, suyos, lista, visible: !q || normalizar(p.nombre).includes(q) || lista.length > 0, porChico: Boolean(q) && suyos.some(coincide) };
    })
    .filter((x) => x.visible);
  const sinProfeVisibles = q ? vista.sinProfe.filter(coincide) : vista.sinProfe;

  const repartir = async () => {
    setAviso(null);
    const r = await pedir('/repartir', 'POST', { colonia_id: colonia.id });
    if (r) setAviso(`Listo: ${r.asignados === 1 ? 'se asignó 1 chico' : `se asignaron ${r.asignados} chicos`}.`);
  };

  const rehacerGrupo = async (g) => {
    if (!window.confirm(`¿Repartir de nuevo ${g.label.toLowerCase()} entre ${g.profes.map((p) => p.nombre).join(', ')}? Se pierden los cambios hechos a mano en este grupo.`)) return;
    setAviso(null);
    const r = await pedir('/repartir', 'POST', { colonia_id: colonia.id, grupo: g.id, rehacer: true });
    if (r) setAviso(`Listo: ${g.label.toLowerCase()} quedó repartido de nuevo.`);
  };

  const elegir = (n, profesorId) => {
    setAviso(null);
    return pedir('/asignar', 'PUT', { inscripcion_id: n.id, profesor_id: profesorId });
  };

  const descargar = async (profes) => {
    setOcupado(true);
    setError(null);
    try {
      const { pdfPlanillas } = await import('../../utils/pdfProfesores');
      const pdf = await pdfPlanillas(
        profes.map((p) => ({ profe: p, ninos: vista.porProfe.get(p.id), gruposLabel: p.grupos.map((g) => etiquetas[g]).join(', ') })),
        { coloniaNombre: colonia.nombre, semana }
      );
      const nombre = profes.length === 1 ? profes[0].nombre : `Profesores ${colonia.nombre}`;
      descargarArchivo(pdf.output('blob'), `Planilla_${slug(nombre)}${semana ? `_${semana}` : ''}.pdf`);
    } catch (err) {
      console.error(err);
      setError('No se pudo armar la planilla. Probá de nuevo.');
    } finally {
      setOcupado(false);
    }
  };

  const abrirForm = (p) => {
    setErrorForm(null);
    setForm(p ? { id: p.id, nombre: p.nombre, nota: p.nota || '', grupos: p.grupos } : { id: null, nombre: '', nota: '', grupos: [] });
  };

  const guardar = async (e) => {
    e.preventDefault();
    const { id, ...resto } = form;
    const r = await pedir(id ? `/${id}` : '', id ? 'PUT' : 'POST', { ...resto, colonia_id: colonia.id }, setErrorForm);
    if (r) setForm(null);
  };

  const borrar = async (p) => {
    const n = vista.porProfe.get(p.id).length;
    if (!window.confirm(`¿Quitar a ${p.nombre}?${n ? ` Tiene ${chicos(n)} a cargo: quedan sin profe.` : ''}`)) return;
    setAviso(null);
    await pedir(`/${p.id}`, 'DELETE');
  };

  const conChicos = vista.profes.filter((p) => vista.porProfe.get(p.id).length > 0);

  return (
    <div className="stats prof">
      <section className="hero-banner stats-banner" aria-label="Resumen de profesores" style={{ marginBottom: 0 }}>
        <div className={isMobileView ? 'hero-chips-mobile' : 'stats-filter'} role="group" aria-label="Elegir localidad">
          {colonias.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`hero-chip ${c.id === colonia.id ? 'active' : ''}`}
              aria-pressed={c.id === colonia.id}
              onClick={() => {
                setColoniaElegida(c.id);
                setAviso(null);
              }}
            >
              {c.nombre}
            </button>
          ))}
        </div>
        <div className="insc-kpis" style={{ marginTop: 16 }}>
          <div>
            <b>{vista.profes.length}</b> profes
          </div>
          <div>
            <b>{vista.ninos.length - vista.sinProfe.length}</b> chicos con profe
          </div>
          <div>
            <b>{vista.sinProfe.length}</b> sin profe
          </div>
        </div>
      </section>

      {error && (
        <div className="notice danger" role="alert">
          <AlertCircle size={20} /> {error}
        </div>
      )}
      {aviso && (
        <div className="notice ok" role="status">
          <CheckCircle2 size={20} /> {aviso}
        </div>
      )}

      <section className="stats-card" aria-labelledby="prof-lista-h">
        <div className="prof-head">
          <h3 id="prof-lista-h">Profesores y sus chicos</h3>
          <button type="button" className="md3-btn md3-btn-tonal" onClick={() => abrirForm(null)}>
            <UserPlus size={18} /> Agregar profe
          </button>
        </div>
        <div className="prof-barra">
          <label className="insc-buscar">
            <Search size={18} />
            <input
              type="search"
              placeholder="Buscar un chico o un profe"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar un chico o un profe"
            />
          </label>
          <label className="prof-semana">
            <span>Asistencia de la semana del</span>
            <input type="date" className="md3-input" value={semana} onChange={(e) => setSemana(e.target.value)} />
          </label>
          <button type="button" className="md3-btn md3-btn-outlined" onClick={() => descargar(conChicos)} disabled={ocupado || !conChicos.length}>
            {ocupado ? <Loader2 size={18} className="spin" /> : <FileDown size={18} />} Descargar todas
          </button>
        </div>

        {vista.repartibles > 0 && (
          <button type="button" className="md3-btn md3-btn-filled prof-repartir" onClick={repartir} disabled={ocupado}>
            <Shuffle size={18} /> {vista.repartibles === 1 ? 'Repartir al que no tiene profe' : `Repartir a los ${vista.repartibles} sin profe`}
          </button>
        )}
        {sinProfeVisibles.length > 0 && (
          <details className="prof-item is-falta" open={Boolean(q) || undefined}>
            <summary>
              <span className="prof-item-datos">
                <b>Chicos sin profe</b>
                <span className="insc-sub">{vista.repartibles > 0 ? 'Elegí el profe a mano o usá el botón de repartir' : 'Elegí el profe a mano, o editá un profe y marcá qué grupos atiende'}</span>
              </span>
              <span className="insc-count">{sinProfeVisibles.length}</span>
              <ChevronDown size={20} className="prof-flecha" />
            </summary>
            <ListaChicos ninos={sinProfeVisibles} profes={vista.profes} etiquetas={etiquetas} onElegir={elegir} disabled={ocupado} />
          </details>
        )}

        {profesVisibles.length === 0 && sinProfeVisibles.length === 0 && (
          <div className="insc-vacio">
            <p>{q ? 'No hay chicos ni profes con ese nombre.' : 'Todavía no hay profes en esta localidad.'}</p>
          </div>
        )}

        {profesVisibles.map(({ p, suyos, lista, porChico }) => {
          const abierto = porChico || abiertos.includes(p.id);
          return (
            <div key={p.id} className={`prof-item ${abierto ? 'is-abierto' : ''}`}>
              <div className="prof-item-fila">
                <button
                  type="button"
                  className="prof-item-abrir"
                  aria-expanded={abierto}
                  disabled={!suyos.length}
                  onClick={() => setAbiertos((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))}
                >
                  <span className="prof-item-datos">
                    <b>{p.nombre}</b>
                    <span className="insc-sub">
                      {[p.grupos.map((g) => etiquetas[g]).join(', ') || 'Sin grupo asignado', p.nota].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="insc-count" title={chicos(suyos.length)}>
                    {suyos.length}
                  </span>
                  {suyos.length > 0 && <ChevronDown size={20} className="prof-flecha" />}
                </button>
                <span className="insc-acciones">
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => descargar([p])}
                    disabled={ocupado || !suyos.length}
                    title={suyos.length ? 'Descargar planilla en PDF' : 'Todavía no tiene chicos'}
                    aria-label={`Descargar la planilla de ${p.nombre}`}
                  >
                    <FileDown size={18} />
                  </button>
                  <button type="button" className="tool-btn" onClick={() => abrirForm(p)} title="Editar" aria-label={`Editar a ${p.nombre}`}>
                    <Edit3 size={18} />
                  </button>
                  <button type="button" className="tool-btn danger" onClick={() => borrar(p)} disabled={ocupado} title="Quitar" aria-label={`Quitar a ${p.nombre}`}>
                    <Trash2 size={18} />
                  </button>
                </span>
              </div>
              {abierto && lista.length > 0 && (
                <ListaChicos ninos={lista} profes={vista.profes} etiquetas={etiquetas} profe={p} onElegir={elegir} disabled={ocupado} />
              )}
            </div>
          );
        })}
      </section>

      <details className="stats-section">
        <summary>
          Grupos y reparto
          <ChevronDown size={20} />
        </summary>
        <p className="stats-note" style={{ marginTop: 0 }}>
          Cada chico entra en un grupo por su edad y sexo. Las flechas reparten de nuevo un grupo entre sus profes, por ejemplo cuando se suma uno.
        </p>
        <ul className="prof-grupos">
          {vista.grupos.map((g) => (
            <li key={g.id}>
              <div className="prof-grupo-datos">
                <b>{g.label}</b>
                <span className="insc-sub">{g.profes.length ? g.profes.map((p) => p.nombre).join(', ') : 'Ningún profe atiende este grupo'}</span>
              </div>
              <span className="prof-grupo-n">
                {chicos(g.ninos)}
                {g.sinProfe > 0 && <span className="prof-falta">{g.sinProfe} sin profe</span>}
              </span>
              <button
                type="button"
                className="tool-btn"
                onClick={() => rehacerGrupo(g)}
                disabled={ocupado || !g.profes.length || !g.ninos}
                title="Repartir de nuevo este grupo"
                aria-label={`Repartir de nuevo: ${g.label}`}
              >
                <Shuffle size={18} />
              </button>
            </li>
          ))}
        </ul>
      </details>

      <Hoja open={Boolean(form)} onClose={() => setForm(null)} isMobile={isMobileView} maxWidth={560}>
        {form && (
          <form onSubmit={guardar}>
            <h3 style={{ fontSize: '1.3rem', marginBottom: 16 }}>{form.id ? 'Editar profe' : `Agregar profe en ${colonia.nombre}`}</h3>
            <div className="md3-field">
              <label className="md3-label" htmlFor="prof-nombre">
                Apellido y nombre
              </label>
              <input
                id="prof-nombre"
                className="md3-input"
                required
                maxLength={80}
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </div>
            <div className="md3-field">
              <label className="md3-label" htmlFor="prof-nota">
                Aclaración (opcional)
              </label>
              <input
                id="prof-nota"
                className="md3-input"
                maxLength={80}
                placeholder="Ejemplo: Solo martes"
                value={form.nota}
                onChange={(e) => setForm({ ...form, nota: e.target.value })}
              />
            </div>
            <fieldset className="clima-fieldset">
              <legend className="md3-label">Grupos que atiende</legend>
              {form.id && <span className="field-hint">Si sacás un grupo, los chicos de ese grupo que tenía quedan sin profe.</span>}
              <div className="gf-options prof-form-grupos">
                {datos.grupos.map((g) => (
                  <label key={g.id} className="gf-option">
                    <input
                      type="checkbox"
                      checked={form.grupos.includes(g.id)}
                      onChange={(e) => setForm({ ...form, grupos: e.target.checked ? [...form.grupos, g.id] : form.grupos.filter((x) => x !== g.id) })}
                    />
                    <span className="box">
                      <Check size={16} strokeWidth={3} />
                    </span>
                    <span className="opt-main">{g.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {errorForm && (
              <div className="notice danger" role="alert" style={{ marginTop: 14 }}>
                <AlertCircle size={20} /> {errorForm}
              </div>
            )}
            <div className="sheet-actions">
              <button type="button" className="md3-btn md3-btn-outlined" onClick={() => setForm(null)}>
                Cancelar
              </button>
              <button type="submit" className="md3-btn md3-btn-filled" disabled={ocupado}>
                Guardar
              </button>
            </div>
          </form>
        )}
      </Hoja>
    </div>
  );
}
