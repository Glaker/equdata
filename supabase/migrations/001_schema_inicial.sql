-- EquData — Migración 001: schema inicial
-- Tablas base del dominio. Ejecutar antes que 002 (RLS) y 003 (RPCs).

CREATE TABLE establecimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  renspa TEXT,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  imagen_mapa_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE caballos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  fecha_nacimiento DATE,
  generacion TEXT,
  sexo TEXT NOT NULL CHECK (sexo IN ('MACHO', 'HEMBRA')),
  categoria TEXT NOT NULL CHECK (categoria IN (
    'PADRILLO', 'CAPADO', 'YEGUA', 'POTRILLO',
    'POTRILLA', 'YEGUA_RECEPTORA'
  )),
  pelaje TEXT,
  tipo_origen TEXT DEFAULT 'NATURAL'
    CHECK (tipo_origen IN ('NATURAL', 'EMBRION', 'CLON')),
  padre_id UUID REFERENCES caballos(id) ON DELETE SET NULL,
  madre_id UUID REFERENCES caballos(id) ON DELETE SET NULL,
  receptora_id UUID REFERENCES caballos(id) ON DELETE SET NULL,
  centro_transferencia TEXT,
  dador_id UUID REFERENCES caballos(id) ON DELETE SET NULL,
  domador TEXT,
  microchip TEXT,
  estado TEXT NOT NULL DEFAULT 'ACTIVO'
    CHECK (estado IN ('ACTIVO', 'VENDIDO', 'MUERTO', 'ELIMINADO')),
  detalle_baja TEXT,
  notas TEXT,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  potrero_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE potreros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  hectareas NUMERIC,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE caballos ADD CONSTRAINT caballos_potrero_fk
  FOREIGN KEY (potrero_id) REFERENCES potreros(id) ON DELETE SET NULL;

CREATE TABLE eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caballo_id UUID NOT NULL REFERENCES caballos(id) ON DELETE CASCADE,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN (
    'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA',
    'TACTO', 'PREÑEZ', 'PARTO', 'DESTETE',
    'DOMA', 'TRATAMIENTO', 'HERRADO', 'DENTADO',
    'OTRO', 'BAJA', 'VENTA'
  )),
  fecha_evento DATE NOT NULL,
  descripcion TEXT,
  resultado TEXT,
  costo NUMERIC,
  datos_extra JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE imagenes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caballo_id UUID REFERENCES caballos(id) ON DELETE CASCADE,
  evento_id UUID REFERENCES eventos(id) ON DELETE CASCADE,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN (
    'CROQUIS', 'FOTO', 'RADIOGRAFIA', 'ECOGRAFIA', 'OTRO'
  )),
  descripcion TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (caballo_id IS NOT NULL OR evento_id IS NOT NULL)
);

CREATE TABLE agenda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caballo_id UUID REFERENCES caballos(id) ON DELETE CASCADE,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  fecha_programada DATE NOT NULL,
  tipo TEXT,
  completado BOOLEAN DEFAULT FALSE,
  dias_anticipacion INTEGER DEFAULT 3,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE caja (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('INGRESO', 'EGRESO')),
  categoria TEXT NOT NULL,
  detalle TEXT,
  monto NUMERIC NOT NULL DEFAULT 0,
  caballo_id UUID REFERENCES caballos(id) ON DELETE SET NULL,
  caballo_nombre_en_momento TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE suscripciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  plan_nombre TEXT NOT NULL DEFAULT 'PRUEBA',
  estado TEXT NOT NULL DEFAULT 'ACTIVO',
  fecha_vencimiento DATE,
  limite_caballos INTEGER DEFAULT 20,
  limite_establecimientos INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE campo_miembros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rol TEXT NOT NULL CHECK (rol IN ('VETERINARIO', 'CUIDADOR')),
  invitado_por UUID REFERENCES auth.users(id),
  apodo TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(establecimiento_id, user_id)
);

CREATE TABLE campo_invitaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  rol TEXT NOT NULL CHECK (rol IN ('VETERINARIO', 'CUIDADOR')),
  token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  usado BOOLEAN DEFAULT FALSE,
  creado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days')
);
