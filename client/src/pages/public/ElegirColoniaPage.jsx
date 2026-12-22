import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, HeartHandshake, Sun, Waves } from 'lucide-react';
import { Cabecera, CartelCupoLleno, Logos } from './FormularioOtrasInscripcionesPage';
import '../../styles/inscripcion-flyer.css';

// Primera pantalla de /inscripcion: se elige a qué colonia inscribirse y se pasa al formulario que corresponde.
export const OPCIONES_COLONIA = [
  {
    id: 'ninos',
    titulo: 'Colonia de Verano para chicos y chicas',
    detalle: 'De 5 a 14 años. Incluye la ficha de salud.',
    Icono: Sun
  },
  {
    id: 'aquagym',
    titulo: 'Aquagym para adultos mayores',
    detalle: 'Actividad en el agua para personas mayores.',
    Icono: Waves
  },
  {
    id: 'discapacidad',
    titulo: 'Colonia para personas con discapacidad',
    detalle: 'Inscripción personal o a través de una institución.',
    Icono: HeartHandshake
  }
];

// cuposLlenos: ids con el cupo lleno. Siguen a la vista con el cartel, pero solo el personal (esPersonal) puede entrar.
export default function ElegirColoniaPage({ onElegir, cuposLlenos = [], esPersonal = false }) {
  const reduceMotion = useReducedMotion();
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
          <h1>¿En qué colonia querés inscribirte?</h1>
          <p className="gf-desc">Elegí una opción y te llevamos al formulario que corresponde.</p>
        </motion.div>

        <nav className="fl-eleccion" aria-label="Tipo de colonia">
          {OPCIONES_COLONIA.map(({ id, titulo, detalle, Icono }, i) => {
            const lleno = cuposLlenos.includes(id);
            return (
              <motion.button
                key={id}
                type="button"
                className={`fl-eleccion-op${lleno ? ' is-lleno' : ''}`}
                disabled={lleno && !esPersonal}
                onClick={() => onElegir(id)}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1], delay: 0.08 + i * 0.06 }}
              >
                <span className="fl-eleccion-icono" aria-hidden="true">
                  <Icono size={26} />
                </span>
                <span className="fl-eleccion-texto">
                  <strong>{titulo}</strong>
                  <span>{detalle}</span>
                </span>
                {lleno && <CartelCupoLleno />}
                {(!lleno || esPersonal) && <ChevronRight size={22} className="fl-eleccion-flecha" aria-hidden="true" />}
              </motion.button>
            );
          })}
        </nav>

        <p className="gf-footer-note">Formulario oficial de la Municipalidad de Valle Viejo · No necesitás crear una cuenta</p>
        <Logos />
      </div>
    </div>
  );
}
