import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Info, Loader2, Send, UserPlus } from 'lucide-react';
import { normalizarCelular, MSG_CELULAR } from '../../utils/celular';
import { API_BASE, asset } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { FondoFlyer, useFondoTurquesa } from './CuentaRegresivaPage';
import '../../styles/inscripcion-flyer.css';

// Formulario /inscripcion2: Aquagym y Colonias para personas con discapacidad.
// Todas las edades, solo datos personales (los del DNI) más teléfono y correo. Sin ficha médica.
// Es independiente del formulario de las colonias de chicos: guarda en otra tabla.

const ACTIVIDADES = [
  { id: 'aquagym', label: 'Aquagym' },
  { id: 'discapacidad', label: 'Colonia para personas con discapacidad' }
];
const SEXOS = [
  { id: 'F', label: 'Femenino' },
  { id: 'M', label: 'Masculino' },
  { id: 'X', label: 'X' }
];
const MSG_OBLIGATORIA = 'Esta pregunta es obligatoria';
const MSG_NOMBRE = 'Escribilo con letras, sin números.';

// Misma regla que el servidor: letras y ningún número (a veces ponen el DNI en lugar del nombre)
const nombreValido = (t) => !/\d/.test(t) && (t.trim().match(/\p{L}/gu) || []).length >= 2;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VACIO = {
  actividad: '',
  colonia_id: '',
  apellido: '',
  nombre: '',
  dni: '',
  sexo: '',
  fecha_nacimiento: '',
  domicilio: '',
  telefono: '',
  email: '',
  viene_institucion: null,
  institucion: ''
};

function edadDesde(fecha) {
  if (!fecha) return null;
  const n = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(n.getTime())) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - n.getFullYear();
  const m = hoy.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) edad--;
  return edad >= 0 && edad < 130 ? edad : null;
}

function Pregunta({ field, title, required, help, error, children, htmlFor }) {
  const TitleTag = htmlFor ? 'label' : 'div';
  return (
    <div className={`gf-q ${error ? 'has-error' : ''}`} data-field={field}>
      <TitleTag className="gf-q-title" htmlFor={htmlFor} id={`${field}-title`}>
        {title}
        {required && <span className="req" aria-hidden="true">*</span>}
      </TitleTag>
      {help && <span className="gf-q-help">{help}</span>}
      {children}
      <AnimatePresence initial={false}>
        {error && (
          <motion.div
            className="gf-error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <AlertCircle size={18} /> {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Opcion({ name, checked, onChange, children, sub, disabled = false, cartel = null }) {
  return (
    <label className={`gf-option${cartel ? ' is-lleno' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} />
      <span className="dot" />
      <span className="opt-main">
        <span>{children}</span>
        {sub && <span className="opt-sub">{sub}</span>}
      </span>
      {cartel}
    </label>
  );
}

function Seccion({ numero, titulo }) {
  return (
    <div className="gf-section-head">
      <h2>
        <span className="lane-no">{numero}</span>
        {titulo}
      </h2>
    </div>
  );
}

// Títulos cuando se llega desde /inscripcion con la actividad ya elegida
const TITULOS = {
  aquagym: 'Inscripción a Aquagym para adultos mayores',
  discapacidad: 'Inscripción a la Colonia para personas con discapacidad'
};

// actividadFija: si viene de la pantalla "¿En qué colonia querés inscribirte?" de /inscripcion,
// la actividad ya está elegida y no se vuelve a preguntar.
// cuposLlenos: actividades con el cupo lleno; se ven con el cartel y solo el personal las puede elegir.
export default function FormularioOtrasInscripcionesPage({ actividadFija = '', onCambiarColonia, cuposLlenos = [] }) {
  const reduceMotion = useReducedMotion();
  const { token } = useAuth();
  const vacio = { ...VACIO, actividad: actividadFija };
  const [datos, setDatos] = useState(vacio);
  const [errores, setErrores] = useState({});
  const [colonias, setColonias] = useState([]);
  const [coloniasCargando, setColoniasCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [creada, setCreada] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/colonias`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const activas = data.filter((c) => c.activa === 1);
          setColonias(activas);
          if (activas.length === 1) setDatos((d) => ({ ...d, colonia_id: String(activas[0].id) }));
        }
      })
      .catch(() => {})
      .finally(() => setColoniasCargando(false));
  }, []);

  const set = (campo, valor) => {
    setDatos((d) => ({ ...d, [campo]: valor }));
    setErrores((e) => {
      if (!e[campo]) return e;
      const n = { ...e };
      delete n[campo];
      return n;
    });
  };

  const celular = normalizarCelular(datos.telefono);
  const edad = edadDesde(datos.fecha_nacimiento);
  const esDiscapacidad = datos.actividad === 'discapacidad';

  const validar = () => {
    const e = {};
    if (!datos.actividad) e.actividad = MSG_OBLIGATORIA;
    if (!datos.colonia_id) e.colonia_id = MSG_OBLIGATORIA;
    if (!datos.apellido.trim()) e.apellido = MSG_OBLIGATORIA;
    else if (!nombreValido(datos.apellido)) e.apellido = MSG_NOMBRE;
    if (!datos.nombre.trim()) e.nombre = MSG_OBLIGATORIA;
    else if (!nombreValido(datos.nombre)) e.nombre = MSG_NOMBRE;
    if (!datos.dni) e.dni = MSG_OBLIGATORIA;
    else if (datos.dni.length < 7) e.dni = 'Tiene que tener al menos 7 números';
    if (!datos.sexo) e.sexo = MSG_OBLIGATORIA;
    if (!datos.fecha_nacimiento) e.fecha_nacimiento = MSG_OBLIGATORIA;
    else if (edad === null) e.fecha_nacimiento = 'Revisá la fecha de nacimiento';
    if (!datos.domicilio.trim()) e.domicilio = MSG_OBLIGATORIA;
    if (!datos.telefono) e.telefono = MSG_OBLIGATORIA;
    else if (!celular) e.telefono = MSG_CELULAR;
    if (!datos.email.trim()) e.email = MSG_OBLIGATORIA;
    else if (!EMAIL_RE.test(datos.email.trim())) e.email = 'Revisá el correo: tiene que ser como nombre@correo.com';
    if (esDiscapacidad) {
      if (datos.viene_institucion === null) e.viene_institucion = MSG_OBLIGATORIA;
      else if (datos.viene_institucion && !datos.institucion.trim()) e.institucion = 'Escribí el nombre de la institución';
    }
    setErrores(e);
    const primero = Object.keys(e)[0];
    if (primero) {
      document
        .querySelector(`[data-field="${primero}"]`)
        ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      return false;
    }
    return true;
  };

  const enviar = async (ev) => {
    ev.preventDefault();
    setErrorMsg('');
    if (!validar()) return;
    setEnviando(true);
    try {
      const res = await fetch(`${API_BASE}/otras-inscripciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          ...datos,
          colonia_id: Number(datos.colonia_id),
          telefono: celular || datos.telefono,
          email: datos.email.trim(),
          viene_institucion: esDiscapacidad ? datos.viene_institucion === true : undefined,
          institucion: esDiscapacidad && datos.viene_institucion ? datos.institucion : ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setErrorMsg(data.error || 'No pudimos guardar la inscripción. Probá de nuevo en unos minutos.');
      else setCreada(data);
    } catch {
      setErrorMsg('No hay conexión con el servidor. Revisá tu internet y volvé a tocar "Enviar".');
    } finally {
      setEnviando(false);
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  };

  /* ---------- Pantalla de éxito ---------- */
  if (creada) {
    return (
      <div className={`gf-page-wrapper insc-flyer${reduceMotion ? ' is-still' : ''}`}>
        <Cabecera reduceMotion={reduceMotion} />
        <div className="gf-container">
          <motion.div
            className="gf-card gf-title-card"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="fl-ok-head">
              <motion.div
                className="fl-ok-icon"
                initial={reduceMotion ? false : { scale: 0.6, opacity: 0, rotate: -12 }}
                animate={{ scale: 1, opacity: 1, rotate: -6 }}
                transition={{ type: 'spring', duration: 0.5, bounce: 0.35, delay: 0.15 }}
              >
                <CheckCircle2 size={32} />
              </motion.div>
              <h1>¡Listo! La inscripción quedó registrada</h1>
            </div>
            <p className="gf-desc" style={{ marginTop: 16 }}>
              <strong>
                {creada.apellido}, {creada.nombre}
              </strong>{' '}
              quedó inscripto/a en <strong>{creada.actividad_nombre}</strong>, sede <strong>{creada.colonia_nombre}</strong>.
            </p>
            <p className="gf-desc">Si hay novedades, te vamos a avisar al teléfono o al correo que cargaste.</p>
            <div className="fl-separador" aria-hidden="true" />
            <button
              type="button"
              className="md3-btn md3-btn-filled md3-btn-big"
              onClick={() => {
                setCreada(null);
                setDatos({ ...vacio, colonia_id: colonias.length === 1 ? String(colonias[0].id) : '' });
                setErrores({});
              }}
            >
              <UserPlus size={20} /> Inscribir a otra persona
            </button>
          </motion.div>
          <Logos />
        </div>
      </div>
    );
  }

  /* ---------- Formulario ---------- */
  return (
    <div className={`gf-page-wrapper insc-flyer${reduceMotion ? ' is-still' : ''}`}>
      <Cabecera reduceMotion={reduceMotion} />

      <div className="gf-container">
        <motion.div
          className="gf-card gf-title-card"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        >
          {onCambiarColonia && <BotonCambiarColonia onClick={onCambiarColonia} />}
          <h1>{TITULOS[actividadFija] || 'Inscripción a Aquagym y Colonias para personas con discapacidad'}</h1>
          <p className="gf-desc">
            {actividadFija ? 'En UTHGRA y Las Tejas.' : 'Para todas las edades, en UTHGRA y Las Tejas.'} Completá los datos
            tal cual figuran en el DNI. Te lleva unos 3 minutos.
          </p>
          <div className="gf-required-note">* Indica que la pregunta es obligatoria</div>
        </motion.div>

        {errorMsg && (
          <div className="notice danger" role="alert">
            <AlertCircle size={22} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={enviar} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Seccion numero={1} titulo={actividadFija ? 'La sede' : 'La actividad'} />

          {!actividadFija && (
            <Pregunta field="actividad" title="¿A qué te inscribís?" required error={errores.actividad}>
              <div className="gf-options">
                {ACTIVIDADES.map((a) => (
                  <Opcion
                    key={a.id}
                    name="actividad"
                    checked={datos.actividad === a.id}
                    onChange={() => set('actividad', a.id)}
                    disabled={cuposLlenos.includes(a.id) && !token}
                    cartel={cuposLlenos.includes(a.id) ? <CartelCupoLleno /> : null}
                  >
                    {a.label}
                  </Opcion>
                ))}
              </div>
            </Pregunta>
          )}

          <Pregunta field="colonia_id" title="¿En qué sede?" required error={errores.colonia_id}>
            {coloniasCargando ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
                <div className="skeleton" style={{ height: 44 }} />
                <div className="skeleton" style={{ height: 44 }} />
              </div>
            ) : colonias.length === 0 ? (
              <div className="notice" style={{ marginTop: 14 }}>
                <Info size={20} />
                <span>Todavía no hay sedes abiertas para inscribirse. Volvé a intentar más adelante.</span>
              </div>
            ) : (
              <div className="gf-options">
                {colonias.map((c) => (
                  <Opcion
                    key={c.id}
                    name="colonia_id"
                    checked={String(c.id) === String(datos.colonia_id)}
                    onChange={() => set('colonia_id', String(c.id))}
                    sub={c.direccion}
                  >
                    {c.nombre}
                  </Opcion>
                ))}
              </div>
            )}
          </Pregunta>

          <AnimatePresence initial={false}>
            {esDiscapacidad && (
              <motion.div
                key="institucion"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <Pregunta
                  field="viene_institucion"
                  title="¿Viene de alguna institución?"
                  required
                  help="Por ejemplo, una escuela especial, un centro de día o una fundación."
                  error={errores.viene_institucion || errores.institucion}
                >
                  <div className="gf-options">
                    <Opcion
                      name="viene_institucion"
                      checked={datos.viene_institucion === true}
                      onChange={() => set('viene_institucion', true)}
                    >
                      Sí
                    </Opcion>
                    <Opcion
                      name="viene_institucion"
                      checked={datos.viene_institucion === false}
                      onChange={() => {
                        set('viene_institucion', false);
                        set('institucion', '');
                      }}
                    >
                      No
                    </Opcion>
                  </div>
                  {datos.viene_institucion === true && (
                    <>
                      <label htmlFor="institucion" className="gf-q-help" style={{ marginTop: 12, color: 'var(--ink-2)' }}>
                        ¿Cuál?
                      </label>
                      <input
                        id="institucion"
                        className="gf-input"
                        style={{ marginTop: 4 }}
                        type="text"
                        placeholder="Nombre de la institución"
                        maxLength={150}
                        value={datos.institucion}
                        onChange={(e) => set('institucion', e.target.value)}
                      />
                    </>
                  )}
                </Pregunta>
              </motion.div>
            )}
          </AnimatePresence>

          <Seccion numero={2} titulo="Datos personales" />

          <Pregunta field="apellido" htmlFor="apellido" title="Apellido" required error={errores.apellido}>
            <input
              id="apellido"
              className="gf-input"
              type="text"
              autoComplete="family-name"
              placeholder="Tu respuesta"
              maxLength={80}
              value={datos.apellido}
              onChange={(e) => set('apellido', e.target.value)}
            />
          </Pregunta>

          <Pregunta field="nombre" htmlFor="nombre" title="Nombre" required error={errores.nombre}>
            <input
              id="nombre"
              className="gf-input"
              type="text"
              autoComplete="given-name"
              placeholder="Tu respuesta"
              maxLength={80}
              value={datos.nombre}
              onChange={(e) => set('nombre', e.target.value)}
            />
          </Pregunta>

          <Pregunta field="dni" htmlFor="dni" title="DNI" required help="Solo números, sin puntos." error={errores.dni}>
            <input
              id="dni"
              className="gf-input short"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Tu respuesta"
              maxLength={9}
              value={datos.dni}
              onChange={(e) => set('dni', e.target.value.replace(/\D/g, ''))}
            />
          </Pregunta>

          <Pregunta field="sexo" title="Sexo" required help="Como figura en el DNI." error={errores.sexo}>
            <div className="gf-options">
              {SEXOS.map((s) => (
                <Opcion key={s.id} name="sexo" checked={datos.sexo === s.id} onChange={() => set('sexo', s.id)}>
                  {s.label}
                </Opcion>
              ))}
            </div>
          </Pregunta>

          <Pregunta
            field="fecha_nacimiento"
            htmlFor="fecha_nacimiento"
            title="Fecha de nacimiento"
            required
            error={errores.fecha_nacimiento}
          >
            <input
              id="fecha_nacimiento"
              className="gf-input"
              type="date"
              value={datos.fecha_nacimiento}
              onChange={(e) => set('fecha_nacimiento', e.target.value)}
            />
            {edad !== null && (
              <p style={{ marginTop: 10, color: 'var(--ink-2)' }}>
                Edad: <strong>{edad} años</strong>
              </p>
            )}
          </Pregunta>

          <Pregunta
            field="domicilio"
            htmlFor="domicilio"
            title="Domicilio"
            required
            help="Como figura en el DNI. Ejemplo: Bº 140 Viviendas, casa 24, San Isidro"
            error={errores.domicilio}
          >
            <input
              id="domicilio"
              className="gf-input"
              type="text"
              autoComplete="street-address"
              placeholder="Tu respuesta"
              maxLength={200}
              value={datos.domicilio}
              onChange={(e) => set('domicilio', e.target.value)}
            />
          </Pregunta>

          <Seccion numero={3} titulo="Contacto" />

          <Pregunta
            field="telefono"
            htmlFor="telefono"
            title="Teléfono o celular"
            required
            help="Con código de área, sin 0 ni 15. Ejemplo: 3834512345."
            error={errores.telefono}
          >
            <input
              id="telefono"
              className="gf-input short"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Tu respuesta"
              maxLength={20}
              value={datos.telefono}
              onChange={(e) => set('telefono', e.target.value)}
            />
            {celular && !errores.telefono && (
              <span className="gf-ok-hint">
                <Check size={16} aria-hidden="true" /> Te vamos a contactar al {celular}
              </span>
            )}
          </Pregunta>

          <Pregunta field="email" htmlFor="email" title="Correo electrónico" required error={errores.email}>
            <input
              id="email"
              className="gf-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="Tu respuesta"
              maxLength={120}
              value={datos.email}
              onChange={(e) => set('email', e.target.value)}
            />
          </Pregunta>

          <div className="gf-nav" style={{ marginTop: 4 }}>
            <button type="submit" className="md3-btn md3-btn-filled md3-btn-big" disabled={enviando}>
              {enviando ? <Loader2 size={20} className="spin" /> : <Send size={20} />}
              {enviando ? 'Enviando…' : 'Enviar inscripción'}
            </button>
          </div>
        </form>

        <p className="gf-footer-note">Formulario oficial de la Municipalidad de Valle Viejo · No necesitás crear una cuenta</p>
        <Logos />
      </div>
    </div>
  );
}

// Cartel torcido sobre las inscripciones que el administrador marcó con el cupo lleno
export function CartelCupoLleno() {
  return <span className="fl-cupo-lleno">Cupo lleno</span>;
}

// Vuelve a la pantalla "¿En qué colonia querés inscribirte?" de /inscripcion
export function BotonCambiarColonia({ onClick }) {
  return (
    <button type="button" className="fl-cambiar-colonia" onClick={onClick}>
      <ArrowLeft size={16} aria-hidden="true" /> Elegir otra colonia
    </button>
  );
}

// Cabecera y pie con el estilo del flyer (copia de los del formulario de las colonias, para no tocarlo)
export function Cabecera({ reduceMotion }) {
  useFondoTurquesa();
  return (
    <>
      <div className="fl-fondo no-print" aria-hidden="true">
        <FondoFlyer cantidadBurbujas={8} />
      </div>
      <header className="fl-head no-print">
        <motion.img
          src={asset('coloniaslogo2027-web.png')}
          alt="Colonias de Verano 2027"
          width="1200"
          height="688"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 13 }}
        />
      </header>
    </>
  );
}

export function Logos() {
  return (
    <footer className="cr-logos fl-logos no-print">
      <img src={asset('cuenta-regresiva/valle-viejo.png')} alt="Valle Viejo Ciudad" className="cr-logo-vv" width="520" height="333" />
      <img src={asset('cuenta-regresiva/susana.png')} alt="Susana" className="cr-logo-susana" width="700" height="279" />
    </footer>
  );
}
