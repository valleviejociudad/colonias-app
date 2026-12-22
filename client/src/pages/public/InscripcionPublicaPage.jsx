import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FormularioInscripcionPage from './FormularioInscripcionPage';
import FormularioOtrasInscripcionesPage from './FormularioOtrasInscripcionesPage';
import ElegirColoniaPage, { OPCIONES_COLONIA } from './ElegirColoniaPage';
import CuentaRegresivaPage from './CuentaRegresivaPage';
import { useAuth } from '../../context/AuthContext';
import { API_BASE } from '../../config';

// El link /inscripcion muestra el formulario o, si el administrador lo pidió, la cuenta regresiva.
// El personal con sesión iniciada siempre ve el formulario (para seguir cargando fichas).
// Con ?vista=cuenta se puede ver la cuenta regresiva aunque esté apagada (vista previa desde el panel).
// Primero se pregunta a qué colonia inscribirse (?tipo=ninos | aquagym | discapacidad) y después se muestra
// el formulario que corresponde. Aquagym y discapacidad usan el mismo formulario que /inscripcion2.
export default function InscripcionPublicaPage() {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const vistaPrevia = params.get('vista') === 'cuenta';
  const [apertura, setApertura] = useState(null);
  const formularioAbierto = useRef(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () =>
      fetch(`${API_BASE}/apertura`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => vivo && setApertura(d))
        .catch(() => vivo && setApertura((prev) => prev || { cuenta_regresiva: false, fecha_apertura: null }));
    cargar();
    // Cuando el administrador apaga el switch, la página pasa sola al formulario
    const id = setInterval(cargar, 30 * 1000);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, []);

  if (!apertura) return <div style={{ minHeight: '100dvh' }} aria-busy="true" />;

  const mostrarCuenta = (vistaPrevia || (apertura.cuenta_regresiva && !token)) && apertura.fecha_apertura;
  if (mostrarCuenta) return <CuentaRegresivaPage fechaApertura={apertura.fecha_apertura} />;

  const tipo = params.get('tipo');
  const elegir = (id) => {
    setParams(id ? { tipo: id } : {});
    window.scrollTo({ top: 0 });
  };
  // Con el cupo lleno las familias no entran al formulario. Si ya lo tenían abierto no se les cierra (perderían la
  // pantalla con el link de su ficha): el servidor rechaza el envío y les avisa.
  const cuposLlenos = apertura.cupos_llenos || [];
  const existe = OPCIONES_COLONIA.some((o) => o.id === tipo);
  const bloqueado = cuposLlenos.includes(tipo) && !token && formularioAbierto.current !== tipo;
  if (!existe || bloqueado) {
    formularioAbierto.current = null;
    return <ElegirColoniaPage onElegir={elegir} cuposLlenos={cuposLlenos} esPersonal={Boolean(token)} />;
  }
  formularioAbierto.current = tipo;
  if (tipo === 'ninos') return <FormularioInscripcionPage onCambiarColonia={() => elegir(null)} />;
  return <FormularioOtrasInscripcionesPage key={tipo} actividadFija={tipo} onCambiarColonia={() => elegir(null)} />;
}
