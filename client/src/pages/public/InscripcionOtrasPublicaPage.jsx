import React, { useEffect, useState } from 'react';
import FormularioOtrasInscripcionesPage from './FormularioOtrasInscripcionesPage';
import CuentaRegresivaPage from './CuentaRegresivaPage';
import { useAuth } from '../../context/AuthContext';
import { API_BASE } from '../../config';

// El link /inscripcion2 (Aquagym y Colonias para personas con discapacidad) respeta la misma
// cuenta regresiva que el formulario de las colonias. El personal con sesión iniciada siempre ve el formulario.
export default function InscripcionOtrasPublicaPage() {
  const { token } = useAuth();
  const [apertura, setApertura] = useState(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      fetch(`${API_BASE}/apertura`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => vivo && setApertura(d))
        .catch(() => vivo && setApertura((prev) => prev || { cuenta_regresiva: false, fecha_apertura: null }));
    cargar();
    const id = setInterval(cargar, 30 * 1000);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, []);

  if (!apertura) return <div style={{ minHeight: '100dvh' }} aria-busy="true" />;

  if (apertura.cuenta_regresiva && !token && apertura.fecha_apertura) {
    return <CuentaRegresivaPage fechaApertura={apertura.fecha_apertura} />;
  }
  return <FormularioOtrasInscripcionesPage cuposLlenos={apertura.cupos_llenos} />;
}
