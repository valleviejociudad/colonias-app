import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { asset } from '../../config';
import '../../styles/cuenta-regresiva.css';

// La fecha se guarda como "AAAA-MM-DDTHH:MM" en hora de Argentina (UTC-3, sin horario de verano)
export const instanteApertura = (fecha) => Date.parse(`${fecha}:00-03:00`);

const SPRING = { type: 'spring', stiffness: 260, damping: 18 };

function partes(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    dias: Math.floor(s / 86400),
    horas: Math.floor((s % 86400) / 3600),
    min: Math.floor((s % 3600) / 60),
    seg: s % 60
  };
}

const dos = (n) => String(n).padStart(2, '0');

/* ---------- Dibujos a mano (como los del flyer) ---------- */

function espiral(cx, cy, vueltas, paso) {
  let d = '';
  const total = vueltas * 2 * Math.PI;
  for (let t = 0; t <= total; t += 0.18) {
    const r = (paso * t) / (2 * Math.PI);
    d += `${t === 0 ? 'M' : 'L'}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)} `;
  }
  return d;
}

function estrella(cx, cy, rExt, rInt) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rExt : rInt;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const Espiral = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 120 120" aria-hidden="true">
    <path d={espiral(60, 60, 2.6, 18)} />
  </svg>
);

const Estrella = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 120 120" aria-hidden="true">
    <polygon points={estrella(60, 62, 52, 22)} />
    <circle cx="60" cy="62" r="5" />
  </svg>
);

const Sol = ({ className }) => {
  const rayos = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI * 2) / 10;
    const b = a + 0.16;
    const p = (r, ang) => `${(100 + r * Math.cos(ang)).toFixed(1)} ${(100 + r * Math.sin(ang)).toFixed(1)}`;
    return `M${p(66, a - 0.12)} Q${p(84, a + 0.2)} ${p(96, b)} Q${p(80, b + 0.1)} ${p(66, a + 0.26)}`;
  });
  return (
    <svg className={`cr-doodle ${className}`} viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="52" />
      {rayos.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
};

const Ojota = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 80 160" aria-hidden="true">
    <path d="M40 8 C64 8 72 40 66 74 C62 100 66 124 58 142 C52 154 28 154 22 142 C14 124 18 100 14 74 C8 40 16 8 40 8 Z" />
    <path d="M40 30 L20 76 M40 30 L60 76" />
    <circle cx="40" cy="30" r="4" />
  </svg>
);

const Palmera = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 260 360" aria-hidden="true">
    <g className="cr-palm-top">
      <path d="M128 92 C100 60 60 52 20 70 C46 72 62 82 72 96 C86 84 104 84 128 92 Z" />
      <path d="M128 92 C150 54 196 44 240 62 C212 66 196 78 188 94 C170 84 150 84 128 92 Z" />
      <path d="M128 92 C110 104 80 130 66 172 C84 150 100 140 116 138 C114 120 118 106 128 92 Z" />
      <path d="M128 92 C150 104 182 126 200 168 C180 148 162 140 146 138 C146 120 140 106 128 92 Z" />
      <path d="M128 92 C126 66 138 34 166 14 C156 38 154 56 158 72" />
    </g>
    <path d="M124 96 C116 170 112 250 98 352 M140 98 C136 170 136 250 128 352" />
    <path d="M118 140 L134 142 M114 180 L132 182 M110 220 L130 222 M106 260 L128 262 M102 300 L126 302" />
  </svg>
);

const Tabla = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 120 320" aria-hidden="true">
    <path d="M60 8 C96 40 108 150 96 250 C90 296 72 312 60 312 C48 312 30 296 24 250 C12 150 24 40 60 8 Z" />
    <path d="M60 30 L60 296" />
  </svg>
);

const Balde = ({ className }) => (
  <svg className={`cr-doodle ${className}`} viewBox="0 0 220 200" aria-hidden="true">
    <path d="M20 70 C40 40 110 36 130 68" />
    <path d="M14 74 L136 74 L122 186 L28 186 Z" />
    <path d="M22 96 L128 96" />
    <path d="M16 74 C30 20 120 20 134 74" />
    <path d="M176 190 L176 60 M164 60 L188 60 L188 20 L164 20 Z" />
    <path d="M160 190 C160 160 192 160 192 190" />
  </svg>
);

/* ---------- Cuadro de cada número (como un sticker de papel) ---------- */

function Unidad({ valor, label, giro, reduceMotion }) {
  return (
    <motion.div
      className="cr-unit"
      style={{ '--giro': `${giro}deg` }}
      initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.8, rotate: giro * 3 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: giro }}
      transition={{ ...SPRING, delay: 0.55 + Math.abs(giro) * 0.05 }}
    >
      <div className="cr-unit-paper">
        <span className="cr-digits" aria-hidden="true">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={valor}
              className="cr-digit-value"
              initial={reduceMotion ? { opacity: 0 } : { y: '-70%', opacity: 0, rotateX: -60 }}
              animate={{ y: '0%', opacity: 1, rotateX: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { y: '70%', opacity: 0, rotateX: 60 }}
              transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
            >
              {valor}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
      <span className="cr-unit-label">{label}</span>
    </motion.div>
  );
}

/* ---------- Fondo del flyer (también lo usa el formulario de inscripción) ---------- */

// Barra de estado y fondo del celular del mismo turquesa que la página
export function useFondoTurquesa() {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const antes = meta?.getAttribute('content');
    const fondoAntes = document.documentElement.style.background;
    meta?.setAttribute('content', '#13bfca');
    document.documentElement.style.background = '#13bfca';
    return () => {
      if (meta && antes) meta.setAttribute('content', antes);
      document.documentElement.style.background = fondoAntes;
    };
  }, []);
}

export function FondoFlyer({ cantidadBurbujas = 14 }) {
  const burbujas = useMemo(
    () =>
      Array.from({ length: cantidadBurbujas }, (_, i) => ({
        left: `${(i * 73) % 100}%`,
        size: 6 + ((i * 37) % 16),
        delay: (i * 1.7) % 12,
        dur: 11 + ((i * 5) % 9)
      })),
    [cantidadBurbujas]
  );

  return (
    <>
      {/* Textura de papel y pintitas */}
      <div className="cr-grain" aria-hidden="true" />

      {/* Dibujos de fondo */}
      <div className="cr-doodles" aria-hidden="true">
        <Sol className="cr-sol" />
        <Espiral className="cr-espiral-1" />
        <Espiral className="cr-espiral-2" />
        <Espiral className="cr-espiral-3" />
        <Estrella className="cr-estrella-1" />
        <Estrella className="cr-estrella-2" />
        <Estrella className="cr-estrella-3" />
        <Estrella className="cr-estrella-4" />
        <Estrella className="cr-estrella-5" />
        <svg className="cr-doodle cr-arco" viewBox="0 0 300 300">
          <path d="M150 20 A130 130 0 1 0 280 150" />
          <path d="M150 70 A80 80 0 1 0 230 150" />
        </svg>
        <Ojota className="cr-ojota-1" />
        <Ojota className="cr-ojota-2" />
        <Palmera className="cr-palmera" />
        <Tabla className="cr-tabla" />
        <Balde className="cr-balde" />
        {burbujas.map((b, i) => (
          <span
            key={i}
            className="cr-burbuja"
            style={{ left: b.left, width: b.size, height: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` }}
          />
        ))}
      </div>
    </>
  );
}

/* ---------- Página ---------- */

export default function CuentaRegresivaPage({ fechaApertura }) {
  const reduceMotion = useReducedMotion();
  const objetivo = useMemo(() => instanteApertura(fechaApertura), [fechaApertura]);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useFondoTurquesa();

  const falta = objetivo - ahora;
  const llego = !Number.isFinite(objetivo) || falta <= 0;
  const p = partes(falta);


  return (
    <div className={`cr-page${reduceMotion ? ' is-still' : ''}`}>
      <FondoFlyer />

      <main className="cr-main">
        <motion.h1
          className="cr-logo"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 13 }}
        >
          <img src={asset('coloniaslogo2027-web.png')} alt="Colonias de Verano 2027" width="1200" height="688" />
        </motion.h1>

        <motion.p
          className="cr-lead"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35, ease: [0.23, 1, 0.32, 1] }}
        >
          {llego ? '¡Ya casi!' : 'Las inscripciones comenzarán en...'}
        </motion.p>

        {llego ? (
          <motion.div
            className="cr-ya"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING}
          >
            <span>Las inscripciones abren en cualquier momento.</span>
            <span className="cr-ya-sub">Volvé a entrar a este link en un ratito.</span>
          </motion.div>
        ) : (
          <>
            <div className="cr-count" role="timer" aria-label={`Faltan ${p.dias} días, ${p.horas} horas y ${p.min} minutos`}>
              <Unidad valor={dos(p.dias)} label={p.dias === 1 ? 'día' : 'días'} giro={-3} reduceMotion={reduceMotion} />
              <Unidad valor={dos(p.horas)} label="horas" giro={2} reduceMotion={reduceMotion} />
              <Unidad valor={dos(p.min)} label="min" giro={-2} reduceMotion={reduceMotion} />
              <Unidad valor={dos(p.seg)} label="seg" giro={3} reduceMotion={reduceMotion} />
            </div>
            <motion.p
                className="cr-fecha"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1, duration: 0.5 }}
              >
                <b>¡Guardá este link para inscribirte!</b>
              </motion.p>
          </>
        )}
      </main>

      <motion.footer
        className="cr-logos"
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 1.2, ease: [0.23, 1, 0.32, 1] }}
      >
        <img src={asset('cuenta-regresiva/valle-viejo.png')} alt="Valle Viejo Ciudad" className="cr-logo-vv" width="520" height="333" />
        <img src={asset('cuenta-regresiva/susana.png')} alt="Susana" className="cr-logo-susana" width="700" height="279" />
      </motion.footer>
    </div>
  );
}
