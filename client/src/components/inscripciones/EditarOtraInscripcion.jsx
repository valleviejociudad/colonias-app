import React, { useState } from 'react';

// Edición de una inscripción a Aquagym o a la Colonia para personas con discapacidad.
// Solo la ve el admin. Las validaciones de los datos las hace el servidor, igual que al inscribir.

const txt = (v) => (v === null || v === undefined ? '' : String(v));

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

const grilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0 12px' };

export default function EditarOtraInscripcion({ item, actividades, colonias, onCancel, onSave }) {
  const [f, setF] = useState(() => ({
    actividad: txt(item.actividad),
    colonia_id: txt(item.colonia_id),
    apellido: txt(item.apellido),
    nombre: txt(item.nombre),
    dni: txt(item.dni),
    sexo: txt(item.sexo),
    fecha_nacimiento: txt(item.fecha_nacimiento),
    domicilio: txt(item.domicilio),
    telefono: txt(item.telefono),
    email: txt(item.email),
    viene_institucion: item.viene_institucion === 1 ? 'si' : item.viene_institucion === 0 ? 'no' : '',
    institucion: txt(item.institucion)
  }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const esDiscapacidad = f.actividad === 'discapacidad';
  // Las sedes activas más la que ya tenía, aunque hoy esté inactiva
  const sedes = colonias.filter((c) => c.activa === 1 || c.id === item.colonia_id);

  const input = (k, extra = {}) => (
    <input id={`eo-${k}`} className="md3-input" type="text" value={f[k]} onChange={(e) => set(k, e.target.value)} required {...extra} />
  );

  const enviar = async (e) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      const msg = await onSave({
        ...f,
        colonia_id: Number(f.colonia_id),
        viene_institucion: esDiscapacidad ? f.viene_institucion === 'si' : undefined,
        institucion: esDiscapacidad && f.viene_institucion === 'si' ? f.institucion : ''
      });
      if (msg) setError(msg);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <h3 style={{ fontSize: '1.3rem' }}>Editar inscripción</h3>
      <p style={{ color: 'var(--ink-2)', margin: '4px 0 16px' }}>
        {item.apellido}, {item.nombre} · {item.actividad_nombre}
      </p>

      <form onSubmit={enviar}>
        <div style={grilla}>
          <Campo id="eo-actividad" label="Actividad">
            <select id="eo-actividad" className="md3-select" value={f.actividad} onChange={(e) => set('actividad', e.target.value)} required>
              {actividades.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="eo-colonia_id" label="Sede">
            <select id="eo-colonia_id" className="md3-select" value={f.colonia_id} onChange={(e) => set('colonia_id', e.target.value)} required>
              {sedes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                  {c.activa === 1 ? '' : ' (inactiva)'}
                </option>
              ))}
            </select>
          </Campo>
          {esDiscapacidad && (
            <Campo id="eo-viene_institucion" label="¿Viene de una institución?">
              <select
                id="eo-viene_institucion"
                className="md3-select"
                value={f.viene_institucion}
                onChange={(e) => set('viene_institucion', e.target.value)}
                required
              >
                {!f.viene_institucion && <option value="">Elegí una opción</option>}
                <option value="si">Sí</option>
                <option value="no">No</option>
              </select>
            </Campo>
          )}
          {esDiscapacidad && f.viene_institucion === 'si' && (
            <Campo id="eo-institucion" label="Nombre de la institución">
              {input('institucion', { maxLength: 150 })}
            </Campo>
          )}
          <Campo id="eo-apellido" label="Apellido">
            {input('apellido', { maxLength: 80 })}
          </Campo>
          <Campo id="eo-nombre" label="Nombre">
            {input('nombre', { maxLength: 80 })}
          </Campo>
          <Campo id="eo-dni" label="DNI">
            {input('dni', { inputMode: 'numeric' })}
          </Campo>
          <Campo id="eo-sexo" label="Sexo">
            <select id="eo-sexo" className="md3-select" value={f.sexo} onChange={(e) => set('sexo', e.target.value)} required>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
              <option value="X">X</option>
            </select>
          </Campo>
          <Campo id="eo-fecha_nacimiento" label="Fecha de nacimiento">
            {input('fecha_nacimiento', { type: 'date' })}
          </Campo>
          <Campo id="eo-telefono" label="Celular (sin 0 ni 15)">
            {input('telefono', { inputMode: 'tel' })}
          </Campo>
          <Campo id="eo-domicilio" label="Domicilio" full>
            {input('domicilio', { maxLength: 200 })}
          </Campo>
          <Campo id="eo-email" label="Correo" full>
            {input('email', { type: 'email', maxLength: 120 })}
          </Campo>
        </div>

        {error && (
          <p role="alert" style={{ color: 'var(--error, #b3261e)', margin: '12px 0 0', fontWeight: 600 }}>
            {error}
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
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
