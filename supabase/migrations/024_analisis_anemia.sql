-- 024 · Evento ANEMIA: el análisis de Anemia Infecciosa Equina (AIE)
--
-- Pedido de Gero (10/12/2026). El análisis de AIE (prueba de Coggins /
-- inmunodifusión en agar, la única admitida oficialmente por la Res. SENASA
-- 617/2005) es el papel que se le pide a un equino para moverse, competir o
-- entrar a un remate. Hasta ahora sólo se podía cargar como OTRO, y con eso la
-- ficha no tenía cómo saber si el animal tiene el análisis vigente.
--
-- Qué se guarda y dónde (sin columnas nuevas):
--   · fecha_evento → la fecha de EXTRACCIÓN de la sangre. La vigencia se cuenta
--     desde ahí (60 días para un movimiento), no desde que llegó el resultado.
--   · resultado    → 'Negativo' o 'Positivo', exactamente así. Lo escribe un
--     desplegable (src/anemia.ts) y de ese texto se deriva el estado de la ficha.
--   · datos_extra  → { laboratorio, certificado, veterinario }: el laboratorio
--     de la red oficial, el Nº de certificado y quién extrajo la muestra. Son
--     datos del papel, no se calcula nada con ellos: no merecen columna propia.
--
-- El estado (Al día / Positivo / Vencido) NO se guarda: se DERIVA del último
-- análisis, igual que la sanidad vencida. Una columna sería una segunda fuente
-- que se desincroniza el día 61 sin que nadie la toque.
--
-- Como en la 016, el CHECK se reemplaza entero: dos CHECK sobre la misma
-- columna se leen como dos reglas que hay que cruzar a mano.

ALTER TABLE eventos
  DROP CONSTRAINT IF EXISTS eventos_tipo_check;

ALTER TABLE eventos
  ADD CONSTRAINT eventos_tipo_check CHECK (tipo IN (
    'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'ANEMIA',
    'TACTO', 'PREÑEZ', 'PARTO', 'SERVICIO',
    'DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA',
    'TRATAMIENTO', 'HERRADO', 'DENTADO',
    'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
    'OTRO', 'BAJA', 'VENTA'
  ));
