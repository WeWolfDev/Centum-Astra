import { useCallback, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AreasProvider } from './context/AreasContext';
import { CalendarioProvider, useCalendario } from './context/CalendarioContext';
import { MaterialProvider } from './context/MaterialContext';

import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import PanelCalendario from './components/calendario/PanelCalendario';

import LandingPage from './pages/landing/LandingPage';
import Login from './pages/auth/Login';
import PuertaAcceso from './pages/auth/PuertaAcceso';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminCursos from './pages/admin/AdminCursos';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import StudentDashboard from './pages/student/StudentDashboard';
import Area from './pages/areas/Area';
import Material from './pages/modules/Material';
import SimuladoresQuizzes from './pages/exam/SimuladoresQuizzes';
import MaestroQuizzes from './pages/exam/MaestroQuizzes';
import PagosAdmin from './pages/admin/PagosAdmin';
import PagosAlumno from './pages/student/PagosAlumno';
import Calendario from './pages/calendario/Calendario';
import { useAviso } from './components/rediseno/Aviso';
import { estaAbierta } from './lib/calendario';
import { getEvaluationModule } from './lib/evaluacionesService';

function AppContent() {
  const { user, isInitializing } = useAuth();
  const calendario = useCalendario();
  const { mostrar: avisar } = useAviso();
  const { cambiar: cambiarCalendario } = calendario;
  const ocultarCalendario = useCallback(() => cambiarCalendario(false), [cambiarCalendario]);
  const [activeSection, setActiveSection] = useState('dashboard');
  const [activeModuleId, setActiveModuleId] = useState(null);
  // Evaluación que se abre desde el calendario; `vez` permite abrir la misma de nuevo.
  const [pedida, setPedida] = useState({ id: null, pestana: undefined, vez: 0 });
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);

  useEffect(() => {
    const handler = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(true);
    };
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  useEffect(() => {
    setActiveSection('dashboard');
  }, [user?.id]);

  function handleNavigation(section, moduleId = null) {
    setActiveSection(section);
    setActiveModuleId(moduleId);
    setPedida(actual => ({ id: null, pestana: undefined, vez: actual.vez + 1 }));
    if (isMobile) setSidebarOpen(false);
  }

  // Los quizzes del alumno viven en su área; lo demás, en la sección de evaluaciones.
  async function abrirDesdeCalendario(evento) {
    if (isMobile) cambiarCalendario(false);
    let areaId = null;
    if (user.role === 'student' && evento.tipo === 'quiz') {
      try {
        areaId = evento.moduloId ?? await getEvaluationModule(evento.evaluacionId);
      } catch (e) {
        avisar({ tipo: 'error', mensaje: e.message });
        return;
      }
    }
    handleNavigation(areaId ? 'area' : 'exam', areaId);
    // Con cuentas reales solo se señala; en la demo se abre, si ya se puede.
    const sePide = evento.evaluacionId && (!calendario.esEjemplo || estaAbierta(evento, new Date()));
    setPedida(actual => ({ ...actual, id: sePide ? evento.evaluacionId : null, pestana: 'quizzes' }));
  }

  function verCalendarioCompleto() {
    handleNavigation('calendar');
    if (isMobile) cambiarCalendario(false);
  }

  const [showLogin, setShowLogin] = useState(false);

  // Evita mostrar la landing un instante mientras se restaura la sesión de Supabase.
  if (isInitializing) {
    return (
      <div role="status" className="flex items-center justify-center min-h-screen text-white/60 text-sm">
        Cargando…
      </div>
    );
  }

  if (!user) {
    if (showLogin) return <Login onBack={() => setShowLogin(false)} />;
    return <LandingPage onLoginClick={() => setShowLogin(true)} />;
  }

  function renderSection() {
    if (activeSection === 'calendar' && calendario.disponible) return <Calendario compacto={isMobile} onAbrir={abrirDesdeCalendario} />;

    if (user.role === 'admin') {
      if (activeSection === 'dashboard') return <AdminDashboard view="overview" onNavigate={handleNavigation} />;
      if (activeSection === 'students')  return <AdminDashboard view="students" />;
      if (activeSection === 'courses')   return <AdminCursos />;
    }

    if (user.role === 'teacher') {
      if (activeSection === 'dashboard') return <TeacherDashboard setActiveSection={handleNavigation} />;
    }

    if (user.role === 'student') {
      if (activeSection === 'dashboard') return <StudentDashboard setActiveSection={handleNavigation} />;
      if (activeSection === 'area') {
        return <Area key={pedida.vez} areaId={activeModuleId} inicial={pedida.pestana} evaluacionInicial={pedida.id} />;
      }
      if (activeSection === 'exam')      return <SimuladoresQuizzes key={pedida.vez} evaluacionInicial={pedida.id} />;
      if (activeSection === 'payments')  return <PagosAlumno />;
    }

    if (user.role === 'teacher') {
      if (activeSection === 'modules')   return <Material defaultModuleId={activeModuleId} />;
      if (activeSection === 'exam')      return <MaestroQuizzes />;
    }

    if (user.role === 'admin') {
      if (activeSection === 'modules')   return <Material defaultModuleId={activeModuleId} />;
      if (activeSection === 'exam')      return <MaestroQuizzes conSimuladores />;
      if (activeSection === 'payments')  return <PagosAdmin />;
    }

    return (
      <div className="flex items-center justify-center h-full text-white/60 text-lg p-8">
        Sección en desarrollo.
      </div>
    );
  }

  return (
    <PuertaAcceso key={user.id}>
      <AreasProvider>
        <div className="flex min-h-screen relative">
          {/* Mobile overlay — closes sidebar on tap outside */}
          {isMobile && sidebarOpen && (
            <div
              onClick={() => setSidebarOpen(false)}
              style={{
                position: 'fixed', inset: 0, zIndex: 45,
                background: 'rgb(12 24 41 / 0.6)',
              }}
            />
          )}

          <Sidebar
            activeSection={activeSection}
            activeModuleId={activeModuleId}
            setActiveSection={handleNavigation}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            isMobile={isMobile}
          />

          <div className="flex-1 flex flex-col relative z-10 min-w-0">
            <Header
              activeSection={activeSection}
              activeModuleId={activeModuleId}
              onMenuToggle={() => setSidebarOpen(p => !p)}
              isMobile={isMobile}
            />
            <div className="flex-1 flex min-h-0">
              <main className="flex-1 min-w-0 overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSection + user.role}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="h-full"
                  >
                    {renderSection()}
                  </motion.div>
                </AnimatePresence>
              </main>
              {calendario.abierto && (
                <PanelCalendario
                  calendario={calendario}
                  pantallaCompleta={isMobile}
                  onOcultar={ocultarCalendario}
                  onAbrir={abrirDesdeCalendario}
                  onVerCompleto={verCalendarioCompleto}
                />
              )}
            </div>
          </div>
        </div>
      </AreasProvider>
    </PuertaAcceso>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MaterialProvider>
        <CalendarioProvider>
          <AppContent />
        </CalendarioProvider>
      </MaterialProvider>
    </AuthProvider>
  );
}
