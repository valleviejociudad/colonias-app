import React, { useState } from 'react';
import { Check } from 'lucide-react';

// Edición de todos los datos de una ficha. Solo la ve el admin (el servidor también lo controla).

const PATOLOGIAS = [
  { key: 'alergias', label: 'Alergias' },
  { key: 'cardiacas', label: 'Cardíacas' },
  { key: 'rinones', label: 'Riñones' },
  { key: 'oncologicas', label: 'Oncológicas' },
  { key: 'tiroides', label: 'Tiroides' },
  { key: 'asmas', label: 'Asma o broncoespasmo' },
  { key: 'diabetes', label: 'Diabetes' },
  { key: 'neurologicas', label: 'Neurológicas' },
  { key: 'oftalmologicas', label: 'De la vista' },
  { key: 'auditivas', label: 'Del oído' },
  { key: 'celiaquia', label: 'Celiaquía' },
  { key: 'discapacidad', label: 'Discapacidad' },
  { key: 'otras', label: 'Otras' }
];

const PARENTESCOS = ['Madre', 'Padre', 'Tutor/a legal', 'Abuelo/a', 'Tío/a'];
const VACUNAS = ['Completo según Calendario Nacional', 'En curso / Pendiente refuerzo', 'Incompleto'];

const txt = (v) => (v === null || v === undefined ? '' : String(v));
const si = (v) => v === 1 || v === true;

function desdeItem(item) {
  const f = {
    colonia_id: txt(item.colonia_id),
    autorizado: si(item.autorizado),
    firma_padre_texto: txt(item.firma_padre_texto),
    firma_profesional_texto: txt(item.firma_profesional_texto),
    nino: {
      apellido_nombre: txt(item.nino_nombre),
      dni: txt(item.nino_dni),
      sexo: txt(item.sexo),
      fecha_nacimiento: txt(item.fecha_nacimiento),
      domicilio: txt(item.domicilio),
      tiene_obra_social: si(item.tiene_obra_social),
      obra_social_nombre: txt(item.obra_social_nombre),
      esquema_vacunacion: txt(item.esquema_vacunacion),
      telefono_nino: txt(item.telefono_nino),
      peso: txt(item.peso),
      talla: txt(item.talla),
      imc: txt(item.imc),
      presion_alta: txt(item.presion_alta),
      presion_baja: txt(item.presion_baja),
      circunferencia_cintura: txt(item.circunferencia_cintura)
    },
    padre: {
      apellido_nombre: txt(item.padre_nombre),
      parentesco: txt(item.parentesco),
      dni: txt(item.padre_dni),
      telefono: txt(item.padre_telefono),
      email: txt(item.padre_email),
      contacto_urgencia: txt(item.contacto_urgencia)
    },
    medica: {
      recibe_atencion_medica: si(item.recibe_atencion_medica),
      atencion_medica_detalle: txt(item.atencion_medica_detalle),
      antecedentes_personales: txt(item.antecedentes_personales),
      observaciones: txt(item.observaciones)
    }
  };
  PATOLOGIAS.forEach(({ key }) => {
    f.medica[`${key}_si`] = si(item[`${key}_si`]);
    f.medica[`${key}_cual`] = txt(item[`${key}_cual`]);
  });
  return f;
}

function aPayload(f) {
  const { presion_alta, presion_baja, sexo, ...nino } = f.nino;
  return {
    colonia_id: Number(f.colonia_id),
    autorizado: f.autorizado,
    firma_padre_texto: f.firma_padre_texto,
    firma_profesional_texto: f.firma_profesional_texto,
    nino: {
      ...nino,
      // Las fichas viejas pueden no tener el dato: si no se elige, no se manda
      ...(sexo ? { sexo } : {}),
      presion_alta,
      presion_baja,
      presion_arterial: presion_alta && presion_baja ? `${presion_alta}/${presion_baja}` : ''
    },
    padre: f.padre,
    medica: f.medica
  };
}

function Campo({ id, label, children, full }) {
  return (
    <div className="md3-field" style={full ? { gridColumn: '1 / -1' } : undefined}>
      <label className="md3-label" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Tilde({ checked, onChange, label }) {
  return (
    <label className="gf-option">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="box">
        <Check size={16} strokeWidth={3} />
      </span>
      <span className="opt-main">
        <span>{label}</span>
      </span>
    </label>
  );
}

const grilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0 12px' };
const titulo = { fontSize: '1rem', margin: '20px 0 8px', color: 'var(--ink-1)' };

export default function EditarFichaCompleta({ item, colonias, onCancel, onSave }) {
  const [f, setF] = useState(() => desdeItem(item));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const setNino = (k, v) => setF((p) => ({ ...p, nino: { ...p.nino, [k]: v } }));
  const setPadre = (k, v) => setF((p) => ({ ...p, padre: { ...p.padre, [k]: v } }));
  const setMedica = (k, v) => setF((p) => ({ ...p, medica: { ...p.medica, [k]: v } }));

  const input = (grupo, setter, k, extra = {}) => (
    <input
      id={`ef-${grupo}-${k}`}
      className="md3-input"
      type="text"
      value={f[grupo][k]}
      onChange={(e) => setter(k, e.target.value)}
      {...extra}
    />
  );

  const enviar = async (e) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      const msg = await onSave(aPayload(f));
      if (msg) setError(msg);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <h3 style={{ fontSize: '1.3rem' }}>Editar ficha</h3>
      <p style={{ color: 'var(--ink-2)', margin: '4px 0 8px' }}>
        {item.nino_nombre} · Ficha {item.nro_ficha}
      </p>

      <form onSubmit={enviar}>
        <h4 style={titulo}>Colonia</h4>
        <Campo id="ef-colonia" label="Colonia, sede y turno">
          <select
            id="ef-colonia"
            className="md3-select"
            value={f.colonia_id}
            onChange={(e) => setF({ ...f, colonia_id: e.target.value })}
            required
          >
            {colonias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
                {c.sede ? ` · ${c.sede}` : ''}
                {c.turno ? ` · ${c.turno}` : ''}
                {c.activa === 1 ? '' : ' (inactiva)'}
              </option>
            ))}
          </select>
        </Campo>

        <h4 style={titulo}>Niño o niña</h4>
        <div style={grilla}>
          <Campo id="ef-nino-apellido_nombre" label="Apellido y nombre" full>
            {input('nino', setNino, 'apellido_nombre', { required: true })}
          </Campo>
          <Campo id="ef-nino-dni" label="DNI">
            {input('nino', setNino, 'dni', { inputMode: 'numeric', required: true })}
          </Campo>
          <Campo id="ef-nino-sexo" label="Nene o nena">
            <select id="ef-nino-sexo" className="md3-select" value={f.nino.sexo} onChange={(e) => setNino('sexo', e.target.value)}>
              {!f.nino.sexo && <option value="">Sin dato</option>}
              <option value="M">Nene</option>
              <option value="F">Nena</option>
            </select>
          </Campo>
          <Campo id="ef-nino-fecha_nacimiento" label="Fecha de nacimiento">
            {input('nino', setNino, 'fecha_nacimiento', { type: 'date', required: true })}
          </Campo>
          <Campo id="ef-nino-telefono_nino" label="Teléfono del niño/a">
            {input('nino', setNino, 'telefono_nino', { inputMode: 'tel' })}
          </Campo>
          <Campo id="ef-nino-domicilio" label="Domicilio" full>
            {input('nino', setNino, 'domicilio')}
          </Campo>
        </div>

        <h4 style={titulo}>Padre, madre o tutor</h4>
        <div style={grilla}>
          <Campo id="ef-padre-apellido_nombre" label="Apellido y nombre" full>
            {input('padre', setPadre, 'apellido_nombre', { required: true })}
          </Campo>
          <Campo id="ef-padre-parentesco" label="Parentesco">
            <select
              id="ef-padre-parentesco"
              className="md3-select"
              value={f.padre.parentesco}
              onChange={(e) => setPadre('parentesco', e.target.value)}
            >
              {!PARENTESCOS.includes(f.padre.parentesco) && <option value={f.padre.parentesco}>{f.padre.parentesco || 'Sin dato'}</option>}
              {PARENTESCOS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="ef-padre-dni" label="DNI">
            {input('padre', setPadre, 'dni', { inputMode: 'numeric' })}
          </Campo>
          <Campo id="ef-padre-telefono" label="Celular (con código de área, sin 0 ni 15)">
            {input('padre', setPadre, 'telefono', { inputMode: 'tel', required: true })}
          </Campo>
          <Campo id="ef-padre-email" label="Correo">
            {input('padre', setPadre, 'email', { type: 'email' })}
          </Campo>
          <Campo id="ef-padre-contacto_urgencia" label="Contacto de urgencia" full>
            {input('padre', setPadre, 'contacto_urgencia')}
          </Campo>
        </div>

        <h4 style={titulo}>Salud</h4>
        <div style={grilla}>
          <Campo id="ef-nino-esquema_vacunacion" label="Vacunas">
            <select
              id="ef-nino-esquema_vacunacion"
              className="md3-select"
              value={f.nino.esquema_vacunacion}
              onChange={(e) => setNino('esquema_vacunacion', e.target.value)}
            >
              {!VACUNAS.includes(f.nino.esquema_vacunacion) && (
                <option value={f.nino.esquema_vacunacion}>{f.nino.esquema_vacunacion || 'Sin dato'}</option>
              )}
              {VACUNAS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="ef-nino-obra_social_nombre" label="Obra social (vacío si no tiene)">
            <input
              id="ef-nino-obra_social_nombre"
              className="md3-input"
              type="text"
              value={f.nino.obra_social_nombre}
              onChange={(e) =>
                setF((p) => ({
                  ...p,
                  nino: { ...p.nino, obra_social_nombre: e.target.value, tiene_obra_social: e.target.value.trim() !== '' }
                }))
              }
            />
          </Campo>
        </div>

        <div className="gf-options" style={{ margin: '4px 0 12px' }}>
          <Tilde
            checked={f.medica.recibe_atencion_medica}
            onChange={(e) => setMedica('recibe_atencion_medica', e.target.checked)}
            label="Recibe atención médica o toma medicación"
          />
        </div>
        {f.medica.recibe_atencion_medica && (
          <Campo id="ef-medica-atencion_medica_detalle" label="¿Cuál?">
            {input('medica', setMedica, 'atencion_medica_detalle')}
          </Campo>
        )}

        <p className="md3-label" style={{ margin: '8px 0' }}>
          Enfermedades o condiciones
        </p>
        <div className="gf-options" style={{ marginBottom: 12 }}>
          {PATOLOGIAS.map(({ key, label }) => (
            <div key={key}>
              <Tilde checked={f.medica[`${key}_si`]} onChange={(e) => setMedica(`${key}_si`, e.target.checked)} label={label} />
              {f.medica[`${key}_si`] && (
                <input
                  className="md3-input"
                  style={{ marginTop: 6 }}
                  type="text"
                  aria-label={`${label}: ¿cuál?`}
                  placeholder="¿Cuál?"
                  value={f.medica[`${key}_cual`]}
                  onChange={(e) => setMedica(`${key}_cual`, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>

        <Campo id="ef-medica-antecedentes_personales" label="Antecedentes personales">
          <textarea
            id="ef-medica-antecedentes_personales"
            rows={2}
            className="md3-textarea"
            value={f.medica.antecedentes_personales}
            onChange={(e) => setMedica('antecedentes_personales', e.target.value)}
          />
        </Campo>

        <h4 style={titulo}>Control de salud</h4>
        <div style={grilla}>
          {[
            ['peso', 'Peso (kg)'],
            ['talla', 'Altura (cm)'],
            ['imc', 'IMC'],
            ['circunferencia_cintura', 'Cintura (cm)'],
            ['presion_alta', 'Presión alta'],
            ['presion_baja', 'Presión baja']
          ].map(([k, label]) => (
            <Campo key={k} id={`ef-nino-${k}`} label={label}>
              {input('nino', setNino, k, { inputMode: 'decimal' })}
            </Campo>
          ))}
        </div>
        <Campo id="ef-medica-observaciones" label="Observaciones e indicaciones de urgencia">
          <textarea
            id="ef-medica-observaciones"
            rows={3}
            className="md3-textarea"
            value={f.medica.observaciones}
            onChange={(e) => setMedica('observaciones', e.target.value)}
          />
        </Campo>

        <h4 style={titulo}>Autorización y firmas</h4>
        <div className="gf-options" style={{ marginBottom: 12 }}>
          <Tilde
            checked={f.autorizado}
            onChange={(e) => setF({ ...f, autorizado: e.target.checked })}
            label="Autorizado/a a participar"
          />
        </div>
        <div style={grilla}>
          <Campo id="ef-firma-padre" label="Firma del padre, madre o tutor">
            <input
              id="ef-firma-padre"
              className="md3-input"
              type="text"
              value={f.firma_padre_texto}
              onChange={(e) => setF({ ...f, firma_padre_texto: e.target.value })}
            />
          </Campo>
          <Campo id="ef-firma-prof" label="Firma y sello del profesional">
            <input
              id="ef-firma-prof"
              className="md3-input"
              type="text"
              value={f.firma_profesional_texto}
              onChange={(e) => setF({ ...f, firma_profesional_texto: e.target.value })}
            />
          </Campo>
        </div>

        {error && (
          <p role="alert" style={{ color: 'var(--error, #b3261e)', margin: '12px 0 0', fontWeight: 600 }}>
            {error}
          </p>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            marginTop: 16,
            flexWrap: 'wrap',
            position: 'sticky',
            bottom: -24,
            background: '#fff',
            padding: '12px 0'
          }}
        >
          <button type="button" className="md3-btn md3-btn-outlined" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="md3-btn md3-btn-filled" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </>
  );
}
