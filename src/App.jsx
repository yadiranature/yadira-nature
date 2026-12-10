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
import Footer from './components/Footer';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => dataApi.getCurrentUser());
  const [activeTab, setActiveTab] = useState('reservar');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [servicios, setServicios] = useState(DEFAULT_SERVICIOS);
  const [profesionales, setProfesionales] = useState(DEFAULT_PROFESIONALES);
  const [reservations, setReservations] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [users, setUsers] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [waitlistCtx, setWaitlistCtx] = useState(null);
  const [bookingPrefill, setBookingPrefill] = useState(null);

  const loadAll = useCallback(async () => {
    const user = dataApi.getCurrentUser();
    setCurrentUser(user);

    const [cfg, srvs, pros, ress, excs, wl, usrs] = await Promise.all([
      dataApi.getConfig(),
      dataApi.getServicios(),
      dataApi.getProfesionales(),
      dataApi.getReservations(),
      dataApi.getExceptions(),
      dataApi.getWaitlist(),
      user?.rol === 'admin' ? dataApi.getUsers() : Promise.resolve([])
    ]);

    setConfig(cfg);
    setServicios(srvs);
    setProfesionales(pros);
    setReservations(ress);
    setExceptions(excs);
    setWaitlist(wl);
    setUsers(usrs);

    if (user?.telefono) {
      const nots = await dataApi.getNotificationsForUser(user.telefono);
      setNotifications(nots);
    } else {
      setNotifications([]);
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
        onLogout={() => {
          dataApi.logout();
          if (activeTab !== 'reservar') setActiveTab('reservar');
        }}
      />

      <main className="container-editorial" style={{ flex: 1 }}>
        {activeTab === 'reservar' && (
          <>
            <SalonHeader config={config} />
            <BookingFlow
              config={config}
              servicios={servicios}
              profesionales={profesionales}
              reservations={reservations}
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

        {activeTab === 'mis-citas' && currentUser && (
          <MyAppointments
            currentUser={currentUser}
            reservations={reservations}
            waitlist={waitlist}
            onCancelReservation={async (id) => {
              await dataApi.cancelReservation(id);
              await loadAll();
            }}
            onDeleteWaitlist={async (id) => {
              await dataApi.deleteWaitlistItem(id);
              await loadAll();
            }}
            onGoToBooking={() => setActiveTab('reservar')}
          />
        )}

        {activeTab === 'admin' && currentUser?.rol === 'admin' && (
          <AdminPanel
            config={config}
            servicios={servicios}
            profesionales={profesionales}
            reservations={reservations}
            exceptions={exceptions}
            users={users}
            waitlist={waitlist}
            onSaveConfig={async (c) => {
              await dataApi.saveConfig(c);
              await loadAll();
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
            onUnblockUser={async (id, tel) => {
              await dataApi.unblockUser(id, tel);
              await loadAll();
            }}
            onDeleteWaitlist={async (id) => {
              await dataApi.deleteWaitlistItem(id);
              await loadAll();
            }}
          />
        )}
      </main>

      <Footer config={config} />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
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
