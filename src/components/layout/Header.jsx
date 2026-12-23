import { motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import { useAreas } from '../../context/AreasContext';
import { useAuth } from '../../context/AuthContext';
import BotonCalendario from '../calendario/BotonCalendario';
import BotonTema from '../rediseno/BotonTema';
import Marca from './Marca';

const titlesByRole = {
  student: {
    calendar:  'Calendario',
    dashboard: 'Inicio',
    exam:      'Simuladores',
    payments:  'Pagos',
  },
  teacher: {
    calendar:  'Calendario',
    dashboard: 'Mis alumnos',
    modules:   'Material',
    exam:      'Quizzes',
  },
  admin: {
    calendar:  'Calendario',
    dashboard: 'Cuentas',
    courses:   'Cursos',
    modules:   'Material',
    exam:      'Simuladores y quizzes',
    payments:  'Pagos',
    students:  'Cuentas',
  },
};

export default function Header({ activeSection, activeModuleId, onMenuToggle, isMobile }) {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] || '';
  const { areas } = useAreas();
  const area = activeSection === 'area' ? areas.find(a => a.id === activeModuleId) : null;
  const titles = titlesByRole[user?.role] || titlesByRole.student;

  return (
    <motion.header
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      style={{
        height: 52,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        borderBottom: '1px solid rgb(var(--c-ink) / calc(0.05 * var(--borde-k)))',
        background: 'rgb(var(--c-void))',
        position: 'relative',
        zIndex: 10,
        flexShrink: 0,
        minWidth: 0,
      }}
    >
      {/* Left — hamburger + logo (mobile) OR section title (desktop) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        {isMobile && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Abrir menú"
            style={{
              background: 'rgb(var(--c-ink) / 0.05)', border: '1px solid rgb(var(--c-ink) / calc(0.08 * var(--borde-k)))',
              borderRadius: 7, padding: '5px', cursor: 'pointer', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'rgb(var(--c-ink) / 0.5)',
              transition: 'color 0.15s ease, background 0.15s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'rgb(var(--c-ink))'; e.currentTarget.style.background = 'rgb(var(--c-ink) / 0.08)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = 'rgb(var(--c-ink) / 0.5)'; e.currentTarget.style.background = 'rgb(var(--c-ink) / 0.05)'; }}
          >
            <Menu size={17} strokeWidth={1.7} />
          </button>
        )}

        {isMobile ? (
          /* Mobile: show logo only (sidebar is hidden, brand identity here) */
          <Marca alto={26} conNombre={false} />
        ) : (
          /* Desktop: section title */
          <span style={{
            fontFamily: '"Bricolage Grotesque", sans-serif',
            fontSize: 15, fontWeight: 700,
            color: 'rgb(var(--c-ink) / 0.88)',
            letterSpacing: '-0.01em',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {area?.title ?? titles[activeSection] ?? 'Panel'}
          </span>
        )}
      </div>

      {/* Right — date (desktop only) + modo claro/oscuro + welcome chip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        {!isMobile && (
          <span style={{ color: 'rgb(var(--c-ink) / 0.6)', fontSize: 12, whiteSpace: 'nowrap' }}>
            {new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        )}

        <BotonCalendario compacto={isMobile} />
        <BotonTema />

        {/* Welcome chip */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 7,
          padding: '4px 10px 4px 6px',
          borderRadius: 999,
          background: 'rgb(var(--c-ink) / 0.04)',
          border: '1px solid rgb(var(--c-ink) / calc(0.07 * var(--borde-k)))',
          minWidth: 0, maxWidth: isMobile ? 160 : 220,
          overflow: 'hidden',
        }}>
          <div style={{
            width: 20, height: 20, borderRadius: '50%',
            background: 'rgb(var(--c-ink) / 0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 9, fontWeight: 700, color: 'rgb(var(--c-ink) / 0.65)',
            flexShrink: 0,
          }}>
            {user?.avatar || firstName?.[0] || '?'}
          </div>
          <span style={{
            color: 'rgb(var(--c-ink) / 0.72)',
            fontSize: isMobile ? 11.5 : 12,
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            Hola, {firstName}
          </span>
        </div>
      </div>
    </motion.header>
  );
}
