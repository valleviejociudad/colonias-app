import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Loader2, LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { asset } from '../../config';
import { FondoFlyer, useFondoTurquesa } from '../public/CuentaRegresivaPage';
import '../../styles/inscripcion-flyer.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useFondoTurquesa();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'No pudimos ingresar. Revisá el correo y la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`gf-page-wrapper insc-flyer login-flyer${reduceMotion ? ' is-still' : ''}`}>
      <div className="fl-fondo" aria-hidden="true">
        <FondoFlyer cantidadBurbujas={8} />
      </div>

      <header className="fl-head login-fl-head">
        <motion.img
          src={asset('coloniaslogo2027-web.png')}
          alt="Colonias de Verano"
          width="1200"
          height="688"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 13 }}
        />
      </header>

      <div className="gf-container login-fl-container">
        <motion.main
          className="gf-card gf-title-card login-fl-card"
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        >
          <h1>Panel de coordinación</h1>
          <p className="gf-desc">Ingresá con tu correo o usuario y tu contraseña municipal.</p>

          <div className="fl-separador" aria-hidden="true" />

          {error && (
            <motion.div
              className="notice danger"
              role="alert"
              style={{ marginBottom: 16 }}
              initial={reduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <AlertCircle size={20} />
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="login-fl-form">
            <div className="login-fl-field">
              <label className="gf-q-title" htmlFor="login-email">
                Correo o usuario
              </label>
              <input
                id="login-email"
                className="gf-input"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="login-fl-field">
              <label className="gf-q-title" htmlFor="login-pass">
                Contraseña
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-pass"
                  className="gf-input"
                  style={{ paddingRight: 56 }}
                  type={verPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pass-toggle"
                  onClick={() => setVerPassword((v) => !v)}
                  aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {verPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button type="submit" className="md3-btn md3-btn-filled md3-btn-big login-fl-submit" disabled={loading}>
              {loading ? <Loader2 size={20} className="spin" /> : <LogIn size={20} />}
              {loading ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>
        </motion.main>

        <div className="login-fl-volver">
          <Link to="/inscripcion" className="fl-link-coord">
            <ArrowLeft size={18} /> Ir al formulario de inscripción
          </Link>
        </div>

        <footer className="login-fl-logos">
          <span className="login-fl-logo">
            <img src={asset('logodeporte.png')} alt="Deporte Valle Viejo" />
          </span>
          <span className="login-fl-logo">
            <img src={asset('logovalleviejociudad.png')} alt="Municipalidad de Valle Viejo" />
          </span>
        </footer>
      </div>
    </div>
  );
}
