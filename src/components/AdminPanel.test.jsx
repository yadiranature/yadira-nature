import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AdminPanel from './AdminPanel';
import { DEFAULT_CONFIG, DEFAULT_PROFESIONALES, DEFAULT_SERVICIOS } from '../services/dataClient';

describe('AdminPanel renderizado inicial', () => {
  it('renderiza el panel de administración sin errores de inicialización', () => {
    const noop = async () => ({ success: true });
    const html = renderToStaticMarkup(
      <AdminPanel
        config={DEFAULT_CONFIG}
        servicios={DEFAULT_SERVICIOS}
        profesionales={DEFAULT_PROFESIONALES}
        reservations={[]}
        exceptions={[]}
        users={[
          {
            id: 'admin-1',
            nombre: 'Yadira',
            apellidos: 'Esteve',
            telefono: '656423857',
            rol: 'admin'
          }
        ]}
        waitlist={[]}
        onSaveConfig={noop}
        onSaveServicio={noop}
        onDeleteServicio={noop}
        onSaveProfesional={noop}
        onDeleteProfesional={noop}
        onSaveException={noop}
        onDeleteException={noop}
        onCreateReservation={noop}
        onUpdateReservationStatus={noop}
        onCancelReservation={noop}
        onDeleteReservation={noop}
        onAddUser={noop}
        onUpdateUser={noop}
        onDeleteUser={noop}
        onResetPassword={noop}
        onBlockUser={noop}
        onUnblockUser={noop}
        onDeleteWaitlist={noop}
        onOpenLegal={() => {}}
      />
    );

    expect(html).toContain('Panel de control');
    expect(html).toContain('Agenda y citas');
    expect(html).toContain('Servicios y tiempos');
  });
});
