-- ==============================================================================
-- LIMPIEZA DE DATOS FICTICIOS DE DEMOSTRACIÓN - YADIRA NATURE
-- Elimina únicamente las 6 clientas de prueba (600111001 - 600111006)
-- y cualquier reserva, lista de espera o aviso vinculado a ellas.
-- ==============================================================================

DELETE FROM public.notificaciones
WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');

DELETE FROM public.lista_espera
WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');

DELETE FROM public.reservas
WHERE telefono_cliente IN ('600111001','600111002','600111003','600111004','600111005','600111006')
   OR notas LIKE '[DEMO]%';

DELETE FROM public.profiles
WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');
