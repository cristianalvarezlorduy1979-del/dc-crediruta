import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { InstallAppBanner } from '../components/InstallAppBanner';

const LOGIN_BG_IMAGE = '/images/login-bg-comercio.jpg';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError((err as Error).message || 'Credenciales inválidas');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="h-dvh w-full relative flex items-center justify-center lg:justify-end bg-slate-950 bg-cover bg-center bg-no-repeat px-4 py-3 sm:px-8 lg:px-14 overflow-y-auto lg:overflow-hidden"
      style={{ backgroundImage: `url('${LOGIN_BG_IMAGE}')` }}
    >
      {/* Vignette / overlay oscuro sutil */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/70 via-slate-950/45 to-slate-950/75" />

      {/* Badge superior izquierdo */}
      <div className="hidden sm:inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-950/75 border border-slate-700/60 backdrop-blur-md text-xs font-semibold tracking-wider text-slate-200 uppercase absolute top-4 left-5 z-10 shadow-lg">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        ECOSISTEMA DC ASESORÍAS
      </div>

      {/* Badge inferior izquierdo */}
      <div className="hidden lg:inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-950/80 border border-slate-700/60 backdrop-blur-md text-xs font-medium text-slate-200 absolute bottom-4 left-5 z-10 shadow-lg">
        Gestión de Préstamos, Cobros y Rutas
      </div>

      {/* Tarjeta de Login compacta (sin scroll vertical en escritorio/portátil) */}
      <div className="relative z-10 w-full max-w-[420px] bg-white/92 backdrop-blur-xl rounded-[24px] shadow-2xl border border-white/60 px-6 py-5 sm:px-7 sm:py-5">
        <div className="flex flex-col items-center text-center">
          <img
            src="/icons/icon-192.png"
            alt="DC CrediRuta"
            className="w-12 h-12 rounded-xl shadow-md ring-2 ring-blue-500/30 object-cover mb-2"
          />
          <span className="text-[10px] font-semibold tracking-[0.22em] text-slate-500 uppercase">
            DC ASESORÍAS
          </span>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 leading-tight">
            DC CREDIRUTA
          </h1>

          <span className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            DC CrediRuta v1.1
          </span>

          <p className="mt-1.5 text-[11px] italic text-slate-500">
            &ldquo;Innovación, control y crecimiento en tu negocio.&rdquo;
          </p>

          <p className="mt-1 text-[10px] font-bold tracking-widest text-teal-700 uppercase">
            SISTEMA INTEGRAL DE PRÉSTAMOS Y COBROS
          </p>

          <h2 className="mt-1.5 text-base font-bold text-slate-900">Iniciar Sesión</h2>
          <p className="text-[11px] text-slate-500">
            Accede a la plataforma con tu usuario o correo electrónico
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Correo Electrónico o Usuario <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-blue-600 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100/90 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                placeholder="dcasesorias@gmail.com"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-slate-700">
                Contraseña <span className="text-red-500">*</span>
              </label>
              <span className="text-[10px] font-medium text-teal-700">
                Acceso administrado
              </span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-100/90 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-sky-600 to-emerald-500 hover:from-blue-700 hover:to-emerald-600 disabled:opacity-60 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all"
          >
            <span>{submitting ? 'Ingresando...' : 'INGRESAR AL SISTEMA'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <InstallAppBanner />
        </form>

        {/* Pie compacto */}
        <div className="mt-3 pt-3 border-t border-slate-200/80 text-center space-y-2">
          <div className="flex items-center justify-center gap-3">
            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Conéctate:
            </span>
            <a
              href="https://wa.me/"
              target="_blank"
              rel="noreferrer"
              title="WhatsApp DC Asesorías"
              className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 flex items-center justify-center transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </a>
            <a
              href="mailto:dcasesoriascol@gmail.com"
              title="Correo DC Asesorías"
              className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 text-blue-600 hover:bg-blue-100 flex items-center justify-center transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[10px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Conexión segura SSL • Ecosistema DC Asesorías</span>
          </div>
        </div>
      </div>
    </div>
  );
};
