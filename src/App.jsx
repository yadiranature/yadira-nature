import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { dataApi, DEFAULT_CONFIG, DEFAULT_PROFESIONALES, DEFAULT_SERVICIOS } from './services/dataClient';
import Navbar from './components/Navbar';
import SalonHeader from './components/SalonHeader';
import BookingFlow from './components/BookingFlow';
import MyAppointments from './components/MyAppointments';
import AdminPanel from './components/AdminPanel';
import AuthModal from './components/AuthModal';
import ProfileModal from './components/ProfileModal';
import WaitlistModal from './components/WaitlistModal';
import SlotFreedAlertModal from './components/SlotFreedAlertModal';
import LegalModal from './components/LegalModal';
import CookieBanner from './components/CookieBanner';
import Footer from './components/Footer';

const COOKIE_ACK_KEY = 'yadira_nature_cookie_ack_v1';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => dataApi.getCurrentUser());
  const [activeTab, setActiveTab] = useState('reservar');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [servicios, setServicios] = useState(DEFAULT_SERVICIOS);
  const [profesionales, setProfesionales] = useState(DEFAULT_PROFESIONALES);
  const [availability, setAvailability] = useState([]);
  const [myReservations, setMyReservations] = useState([]);
  const [myWaitlist, setMyWaitlist] = useState([]);
  const [adminData, setAdminData] = useState({ reservations: [], users: [], waitlist: [] });
  const [exceptions, setExceptions] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);
  const [cookieVisible, setCookieVisible] = useState(() => {
    try {
      return !localStorage.getItem(COOKIE_ACK_KEY);
    } catch {
      return false;
    }
  });
  const [waitlistCtx, setWaitlistCtx] = useState(null);
  const [bookingPrefill, setBookingPrefill] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const user = (await dataApi.refreshSession()) || null;
      setCurrentUser(user);

      const [cfg, srvs, pros, avail, excs] = await Promise.all([
        dataApi.getConfig(),
        dataApi.getServicios(),
        dataApi.getProfesionales(),
        dataApi.getPublicAvailability(),
        dataApi.getExceptions()
      ]);

      setConfig(cfg);
      setServicios(srvs);
      setProfesionales(pros);
      setAvailability(avail);
      setExceptions(excs);

      if (user) {
        const [mineRes, mineWl, nots] = await Promise.all([
          dataApi.getMyReservations(),
          dataApi.getMyWaitlist(),
          dataApi.getNotificationsForUser()
        ]);
        setMyReservations(mineRes);
        setMyWaitlist(mineWl);
        setNotifications(nots);

        if (user.rol === 'admin') {
          const dash = await dataApi.getAdminDashboard();
          setAdminData(dash);
        } else {
          setAdminData({ reservations: [], users: [], waitlist: [] });
        }
      } else {
        setMyReservations([]);
        setMyWaitlist([]);
        setNotifications([]);
        setAdminData({ reservations: [], users: [], waitlist: [] });
      }
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const handler = () => loadAll();
    window.addEventListener('yadira_data_updated', handler);
    window.addEventListener('yadira_user_updated', handler);
    return () => {
      window.removeEventListener('yadira_data_updated', handler);
      window.removeEventListener('yadira_user_updated', handler);
    };
  }, [loadAll]);

  // Aplicar paleta botánica elegida en el Panel de Yadira
  useEffect(() => {
    const theme = config?.temaVisual || 'olivo';
    if (theme === 'olivo') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, [config?.temaVisual]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.leida).length,
    [notifications]
  );

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        currentUser={currentUser}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={unreadCount}
        onOpenNotifications={() => setNotifOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={async () => {
          await dataApi.logout();
          if (activeTab !== 'reservar') setActiveTab('reservar');
        }}
      />

      <main className="container-editorial" style={{ flex: 1 }}>
        {initialLoading ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--ink-secondary)' }}>
            Cargando agenda de {config?.nombreSalon || 'Yadira Nature'}...
          </div>
        ) : activeTab === 'reservar' && (
          <>
            <SalonHeader config={config} />
            <BookingFlow
              config={config}
              servicios={servicios}
              profesionales={profesionales}
              reservations={availability}
              exceptions={exceptions}
              currentUser={currentUser}
              initialPrefill={bookingPrefill}
              onClearPrefill={() => setBookingPrefill(null)}
              onConfirmReservation={async (payload) => {
                const res = await dataApi.createReservation(payload);
                await loadAll();
                return res;
              }}
              onOpenAuth={() => setAuthOpen(true)}
              onOpenProfile={() => setProfileOpen(true)}
              onOpenWaitlist={(fecha, selectedServices) => {
                if (!currentUser) {
                  setAuthOpen(true);
                  return;
                }
                setWaitlistCtx({ fecha, selectedServices });
              }}
            />
          </>
        )}

        {!initialLoading && activeTab === 'mis-citas' && currentUser && (
          <MyAppointments
            currentUser={currentUser}
            config={config}
            reservations={myReservations}
            waitlist={myWaitlist}
            onCancelReservation={async (id) => {
              const res = await dataApi.cancelReservation(id);
              await loadAll();
              return res;
            }}
            onDeleteWaitlist={async (id) => {
              await dataApi.deleteWaitlistItem(id);
              await loadAll();
            }}
            onGoToBooking={() => setActiveTab('reservar')}
          />
        )}

        {!initialLoading && activeTab === 'admin' && currentUser?.rol === 'admin' && (
          <AdminPanel
            config={config}
            servicios={servicios}
            profesionales={profesionales}
            reservations={adminData.reservations}
            exceptions={exceptions}
            users={adminData.users}
            waitlist={adminData.waitlist}
            onSaveConfig={async (c) => {
              const res = await dataApi.saveConfig(c);
              await loadAll();
              return res;
            }}
            onSaveServicio={async (s) => {
              await dataApi.saveServicio(s);
              await loadAll();
            }}
            onDeleteServicio={async (id) => {
              await dataApi.deleteServicio(id);
              await loadAll();
            }}
            onSaveProfesional={async (p) => {
              await dataApi.saveProfesional(p);
              await loadAll();
            }}
            onDeleteProfesional={async (id) => {
              await dataApi.deleteProfesional(id);
              await loadAll();
            }}
            onSaveException={async (ex) => {
              await dataApi.saveException(ex);
              await loadAll();
            }}
            onDeleteException={async (id) => {
              await dataApi.deleteException(id);
              await loadAll();
            }}
            onCreateReservation={async (payload) => {
              const res = await dataApi.createReservation(payload);
              await loadAll();
              return res;
            }}
            onUpdateReservationStatus={async (id, estado) => {
              await dataApi.updateReservationStatus(id, estado);
              await loadAll();
            }}
            onCancelReservation={async (id) => {
              await dataApi.cancelReservation(id);
              await loadAll();
            }}
            onDeleteReservation={async (id) => {
              await dataApi.deleteReservation(id);
              await loadAll();
            }}
            onAddUser={async (u) => {
              const res = await dataApi.addUser(u);
              await loadAll();
              return res;
            }}
            onUpdateUser={async (id, u) => {
              const res = await dataApi.updateUser(id, u);
              await loadAll();
              return res;
            }}
            onDeleteUser={async (id) => {
              await dataApi.deleteUser(id);
              await loadAll();
            }}
            onResetPassword={async (id, tel) => {
              await dataApi.resetPassword(id, tel);
            }}
            onBlockUser={async (payload) => {
              await dataApi.blockUser(payload);
              await loadAll();
            }}
            onUnblockUser={async (id) => {
              await dataApi.unblockUser(id);
              await loadAll();
            }}
            onDeleteWaitlist={async (id) => {
              await dataApi.deleteWaitlistItem(id);
              await loadAll();
            }}
            onOpenLegal={(doc) => setLegalDoc(doc)}
          />
        )}
      </main>

      <Footer config={config} onOpenLegal={(doc) => setLegalDoc(doc)} />

      <CookieBanner
        visible={cookieVisible}
        onAccept={() => {
          localStorage.setItem(COOKIE_ACK_KEY, '1');
          setCookieVisible(false);
        }}
        onOpenPolicy={() => setLegalDoc('cookies')}
      />

      <LegalModal
        isOpen={Boolean(legalDoc)}
        activeDoc={legalDoc || 'privacidad'}
        onChangeDoc={(doc) => setLegalDoc(doc)}
        config={config}
        onClose={() => setLegalDoc(null)}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onLogin={async (tel, pass) => {
          const res = await dataApi.login(tel, pass);
          if (res.success) await loadAll();
          return res;
        }}
        onRegister={async (data) => {
          const res = await dataApi.register(data);
          if (res.success) await loadAll();
          return res;
        }}
      />

      <ProfileModal
        isOpen={profileOpen}
        currentUser={currentUser}
        onClose={() => setProfileOpen(false)}
        onSave={async (payload) => {
          const res = await dataApi.updateProfile(payload);
          if (res.success) await loadAll();
          return res;
        }}
        onExportData={() => dataApi.exportMyData()}
        onDeleteAccount={async (pass) => {
          const res = await dataApi.deleteMyAccount(pass);
          if (res.success) {
            setActiveTab('reservar');
            await loadAll();
          }
          return res;
        }}
      />

      <WaitlistModal
        isOpen={Boolean(waitlistCtx)}
        fecha={waitlistCtx?.fecha}
        selectedServices={waitlistCtx?.selectedServices || []}
        currentUser={currentUser}
        onClose={() => setWaitlistCtx(null)}
        onSubmit={async (payload) => {
          await dataApi.joinWaitlist(payload);
          await loadAll();
        }}
      />

      <SlotFreedAlertModal
        isOpen={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
        onMarkRead={async (id) => {
          await dataApi.markNotificationRead(id);
          await loadAll();
        }}
        onBookFromNotification={(datos) => {
          setBookingPrefill(datos);
          setActiveTab('reservar');
        }}
      />
    </div>
  );
}
