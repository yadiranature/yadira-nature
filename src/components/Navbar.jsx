import React from 'react';
import { Bell, Calendar, ClipboardList, Leaf, LogOut, Settings, User } from 'lucide-react';

export default function Navbar({
  currentUser,
  activeTab,
  setActiveTab,
  unreadCount,
  onOpenNotifications,
  onOpenAuth,
  onOpenProfile,
  onLogout
}) {
  return (
    <header className="nav-editorial">
      <div className="container-editorial nav-inner">
        <button
          type="button"
          className="brand-mark"
          onClick={() => setActiveTab('reservar')}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: '999px',
              backgroundColor: 'var(--olive)',
              color: 'var(--olive-ink)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Leaf size={17} strokeWidth={1.6} />
          </span>
          <span>
            <div className="brand-title">Yadira Nature</div>
            <div className="brand-place">Vilamarxant · Peluquería Natural</div>
          </span>
        </button>

        <nav className="nav-tabs" aria-label="Navegación principal">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'reservar' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('reservar')}
          >
            <Calendar size={15} strokeWidth={1.6} />
            <span>Pedir cita</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'mis-citas' ? 'is-active' : ''}`}
            onClick={() => {
              if (!currentUser) onOpenAuth();
              else setActiveTab('mis-citas');
            }}
          >
            <ClipboardList size={15} strokeWidth={1.6} />
            <span>Mis citas</span>
          </button>

          {currentUser?.rol === 'admin' && (
            <button
              type="button"
              className={`nav-tab ${activeTab === 'admin' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              <Settings size={15} strokeWidth={1.6} />
              <span>Panel Yadira</span>
            </button>
          )}
        </nav>

        <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {currentUser && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenNotifications}
              aria-label="Avisos de huecos"
              style={{ position: 'relative' }}
            >
              <Bell size={15} strokeWidth={1.6} />
              {unreadCount > 0 && (
                <span
                  className="tabular"
                  style={{
                    backgroundColor: 'var(--olive)',
                    color: 'var(--olive-ink)',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '1px 6px'
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          )}

          {currentUser ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenProfile}
                title="Editar mi perfil"
              >
                <User size={15} strokeWidth={1.6} />
                <span>{currentUser.nombre}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut size={15} strokeWidth={1.6} />
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAuth}>
              <User size={15} strokeWidth={1.6} />
              <span>Entrar / Registrarse</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
