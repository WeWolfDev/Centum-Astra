import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Home, FolderOpen, GraduationCap,
  Users, CreditCard, LogOut, X, BookOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Marca from './Marca';
import MenuAreas from './MenuAreas';

// Menú por rol según la matriz de permisos aprobada
// (docs/RESPUESTAS_Y_PREGUNTAS_PENDIENTES_CLIENTE.md, "Permisos por rol").
// El maestro no crea simuladores ni ve pagos. Las clases, videos, Centum Notes y
// quizzes del alumno están en "Mis áreas" (MenuAreas, #138).
const adminNav = [
  { id: 'dashboard', label: 'Cuentas',                 Icon: Users },
  { id: 'courses',   label: 'Cursos',                  Icon: BookOpen },
  { id: 'modules',   label: 'Material',                Icon: FolderOpen },
  { id: 'exam',      label: 'Simuladores y quizzes',   Icon: GraduationCap },
  { id: 'payments',  label: 'Pagos',                   Icon: CreditCard },
];

const teacherNav = [
  { id: 'dashboard', label: 'Mis alumnos',             Icon: Users },
  { id: 'modules',   label: 'Material',                Icon: FolderOpen },
  { id: 'exam',      label: 'Quizzes',                 Icon: GraduationCap },
];

const studentNav = [
  { id: 'dashboard', label: 'Inicio',                  Icon: Home },
  { id: 'exam',      label: 'Simuladores',             Icon: GraduationCap },
  { id: 'payments',  label: 'Pagos',                   Icon: CreditCard },
];

const navByRole = { admin: adminNav, teacher: teacherNav, student: studentNav };

const roleLabel = { admin: 'Administrador', teacher: 'Profesor', student: 'Alumno' };

export default function Sidebar({ activeSection, activeModuleId, setActiveSection, isOpen, onClose, isMobile }) {
  const { user, logout } = useAuth();
  const [logoutHover, setLogoutHover] = useState(false);
  const nav = navByRole[user.role] || studentNav;

  return (
    <motion.aside
      animate={{ x: isMobile ? (isOpen ? 0 : -260) : 0 }}
      initial={{ x: -260 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      style={{
        width: 232,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgb(var(--c-deep))',
        borderRight: '1px solid rgb(var(--c-ink) / calc(0.05 * var(--borde-k)))',
        position: isMobile ? 'fixed' : 'relative',
        top: 0,
        left: 0,
        zIndex: isMobile ? 50 : 20,
        flexShrink: 0,
      }}
    >
      {/* Logotype + close button (mobile) */}
      <div style={{ padding: '20px 20px 18px', borderBottom: '1px solid rgb(var(--c-ink) / calc(0.05 * var(--borde-k)))', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Marca alto={36} />
        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            style={{
              background: 'rgb(var(--c-ink) / 0.06)', border: '1px solid rgb(var(--c-ink) / calc(0.1 * var(--borde-k)))',
              borderRadius: 8, padding: '6px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'rgb(var(--c-ink) / 0.5)',
            }}
          >
            <X size={16} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* User */}
      <div style={{ padding: '14px 20px 16px', borderBottom: '1px solid rgb(var(--c-ink) / calc(0.05 * var(--borde-k)))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            background: 'rgb(var(--c-ink) / 0.06)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 600, color: 'rgb(var(--c-ink) / 0.7)',
            flexShrink: 0,
          }}>
            {user.avatar}
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ color: 'rgb(var(--c-ink) / 0.75)', fontSize: 12.5, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.name.split(' ').slice(0, 2).join(' ')}
            </p>
            <p style={{ color: 'rgb(var(--c-ink) / 0.6)', fontSize: 11, marginTop: 1 }}>
              {roleLabel[user.role]}
            </p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav aria-label="Secciones" style={{ flex: 1, padding: '12px 12px', overflowY: 'auto' }} className="scrollbar-hide">
        {nav.map(({ id, label, Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSection(id)}
              aria-current={active ? 'page' : undefined}
              className={`nav-link ${active ? 'nav-link-active' : ''}`}
              style={{ marginBottom: 2 }}
            >
              <Icon size={16} strokeWidth={active ? 2 : 1.7} aria-hidden="true" style={{ flexShrink: 0, opacity: active ? 1 : 0.7 }} />
              {label}
            </button>
          );
        })}
        {user.role === 'student' && (
          <MenuAreas
            activa={activeSection === 'area' ? activeModuleId : null}
            onAbrir={id => setActiveSection('area', id)}
          />
        )}
      </nav>

      {/* Logout */}
      <div style={{ padding: '12px', borderTop: '1px solid rgb(var(--c-ink) / calc(0.05 * var(--borde-k)))' }}>
        <button
          type="button"
          onClick={logout}
          onMouseEnter={() => setLogoutHover(true)}
          onMouseLeave={() => setLogoutHover(false)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            width: '100%', padding: '9px 14px', borderRadius: 10,
            color: logoutHover ? 'rgb(var(--c-peligro))' : 'rgb(var(--c-ink) / 0.6)',
            fontSize: 13, fontWeight: 500,
            background: logoutHover ? 'rgb(var(--c-peligro) / 0.07)' : 'none',
            border: 'none', cursor: 'pointer',
            transition: 'color 0.15s ease, background 0.15s ease',
          }}
        >
          <LogOut size={15} strokeWidth={1.7} aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </motion.aside>
  );
}
