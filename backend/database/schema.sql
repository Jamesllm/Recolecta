-- Script de Inicialización de Base de Datos para Recolecta+
-- Habilitar extensión PostGIS para georreferenciación espacial
CREATE EXTENSION IF NOT EXISTS postgis;

-- Tipos ENUM
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'incident_status') THEN
        CREATE TYPE incident_status AS ENUM ('pending', 'assigned', 'resolved');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cluster_status') THEN
        CREATE TYPE cluster_status AS ENUM ('active', 'in_progress', 'cleared');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('citizen', 'manager');
    END IF;
END $$;

-- Ubigeo del Perú (INEI): se carga desde database/ubigeo/*.json con npm run db:init
CREATE TABLE IF NOT EXISTS departamentos (
    id_departamento CHAR(2) PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL
);

CREATE TABLE IF NOT EXISTS provincias (
    id_provincia CHAR(4) PRIMARY KEY,
    id_departamento CHAR(2) NOT NULL REFERENCES departamentos(id_departamento),
    nombre VARCHAR(80) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_provincias_departamento ON provincias (id_departamento);

CREATE TABLE IF NOT EXISTS distritos (
    ubigeo CHAR(6) PRIMARY KEY,
    id_provincia CHAR(4) NOT NULL REFERENCES provincias(id_provincia),
    nombre VARCHAR(80) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_distritos_provincia ON distritos (id_provincia);

-- Usuarios (US-01): ciudadanos que reportan y gestores municipales
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL,
    password_hash TEXT NOT NULL,
    ubigeo CHAR(6) NOT NULL REFERENCES distritos(ubigeo),
    role user_role NOT NULL DEFAULT 'citizen',
    terms_accepted_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- El correo es único sin distinguir mayúsculas
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));

-- Tabla de Clústeres Espaciales (generados por el módulo de IA)
CREATE TABLE IF NOT EXISTS clusters (
    id SERIAL PRIMARY KEY,
    centroid GEOMETRY(Point, 4326) NOT NULL,
    incident_count INTEGER DEFAULT 0,
    status cluster_status DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Índice espacial para clusters
CREATE INDEX IF NOT EXISTS idx_clusters_centroid ON clusters USING GIST (centroid);

-- Ejecuciones del agrupamiento K-Means (US-04, Sprint 2): K usado y métricas de calidad.
-- k_mode: 'auto' (K elegido por silueta) o 'manual' (K indicado por el gestor).
CREATE TABLE IF NOT EXISTS cluster_runs (
    id SERIAL PRIMARY KEY,
    k INTEGER NOT NULL,
    k_mode VARCHAR(10) NOT NULL CHECK (k_mode IN ('auto', 'manual')),
    incident_count INTEGER NOT NULL,
    weighted BOOLEAN NOT NULL,
    silhouette REAL,
    davies_bouldin REAL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE clusters ADD COLUMN IF NOT EXISTS run_id INTEGER REFERENCES cluster_runs(id) ON DELETE SET NULL;

-- Reportes ciudadanos (US-02). En el panel se gestionan como «incidentes».
-- user_id es nulo cuando el vecino reporta como invitado; device_id identifica su teléfono de forma anónima.
CREATE TABLE IF NOT EXISTS incidents (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    device_id VARCHAR(64),
    photo_key TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    estimated_size VARCHAR(50) NOT NULL,
    description VARCHAR(280),
    address TEXT,
    reference VARCHAR(140),
    gps_accuracy_m REAL,
    location GEOMETRY(Point, 4326) NOT NULL,
    status incident_status DEFAULT 'pending',
    cluster_id INTEGER REFERENCES clusters(id) ON DELETE SET NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Índices espaciales y de consulta para incidents
CREATE INDEX IF NOT EXISTS idx_incidents_location ON incidents USING GIST (location);
-- Búsquedas por radio en metros (US-03) con ST_DWithin sobre geography
CREATE INDEX IF NOT EXISTS idx_incidents_location_geog ON incidents USING GIST ((location::geography));
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status);
CREATE INDEX IF NOT EXISTS idx_incidents_cluster_id ON incidents (cluster_id);
CREATE INDEX IF NOT EXISTS idx_incidents_user_id ON incidents (user_id);

-- Bases creadas antes del modo invitado: mismas columnas que la definición de arriba
ALTER TABLE incidents ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS device_id VARCHAR(64);
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS reference VARCHAR(140);
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE;
CREATE INDEX IF NOT EXISTS idx_incidents_device_id ON incidents (device_id);

-- Confirmaciones «Sigue ahí» de los vecinos (US-03): una por cuenta y una por teléfono
CREATE TABLE IF NOT EXISTS incident_confirmations (
    id SERIAL PRIMARY KEY,
    incident_id INTEGER NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    device_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CHECK (user_id IS NOT NULL OR device_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_confirmations_user ON incident_confirmations (incident_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_confirmations_device ON incident_confirmations (incident_id, device_id) WHERE device_id IS NOT NULL;

-- Reportes rechazados por el municipio (US-05): duplicados, foto no válida, etc. Guardan el motivo.
ALTER TYPE incident_status ADD VALUE IF NOT EXISTS 'rejected';
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS rejection_reason VARCHAR(120);

-- Historial de estados de cada reporte (US-05 y US-06): alimenta la línea de seguimiento
CREATE TABLE IF NOT EXISTS incident_events (
    id SERIAL PRIMARY KEY,
    incident_id INTEGER NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    status incident_status NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_incident_events_incident ON incident_events (incident_id);

-- Reportes registrados antes del historial: se toma su fecha de registro y la de resolución
INSERT INTO incident_events (incident_id, status, created_at)
SELECT i.id, 'pending', i.created_at FROM incidents i
WHERE NOT EXISTS (SELECT 1 FROM incident_events e WHERE e.incident_id = i.id);
INSERT INTO incident_events (incident_id, status, created_at)
SELECT i.id, 'resolved', i.resolved_at FROM incidents i
WHERE i.resolved_at IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM incident_events e WHERE e.incident_id = i.id AND e.status = 'resolved');

-- Avisos al vecino cuando cambia el estado de sus reportes (US-06). Solo para reportes enviados con cuenta.
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    incident_id INTEGER NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    status incident_status NOT NULL,
    title VARCHAR(120) NOT NULL,
    body TEXT NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE,
    emailed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at DESC);

-- Enlaces para crear una nueva contraseña (US-01): se guarda solo el hash del token y caducan en 30 minutos
CREATE TABLE IF NOT EXISTS password_resets (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Configuración del panel (pantalla A8, US-10): parámetros de la IA y reglas de automatización
CREATE TABLE IF NOT EXISTS settings (
    key VARCHAR(60) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Flota de recogida (pantalla A6): camiones, conductor, capacidad y ruta (clúster) asignada
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'truck_status') THEN
        CREATE TYPE truck_status AS ENUM ('available', 'on_route', 'maintenance');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS trucks (
    id SERIAL PRIMARY KEY,
    plate VARCHAR(10) NOT NULL,
    driver_name VARCHAR(120),
    capacity_tons REAL NOT NULL CHECK (capacity_tons > 0),
    status truck_status NOT NULL DEFAULT 'available',
    cluster_id INTEGER REFERENCES clusters(id) ON DELETE SET NULL,
    assigned_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_trucks_plate ON trucks (UPPER(plate));

-- Recorrido simulado del camión (pantalla A6 y panel general): ruta por calles, paradas y avance.
-- trip = { origin, geometry, cum, length_m, road, stops[], started_at, progress_m, last_tick, dwell_until, state, finished_at }
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS trip JSONB;

-- Conductores (app móvil, perfil «Mi ruta»): cuenta con rol «driver» enlazada a un camión.
-- Con la ruta iniciada, la app envía el GPS del teléfono y el recorrido deja de ser simulado (trip.source = 'gps').
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'driver';
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS driver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_trucks_driver_user ON trucks (driver_user_id) WHERE driver_user_id IS NOT NULL;

-- Acceso al panel municipal (US-10): roles del equipo, cuentas activas o desactivadas y registro de actividad.
--   admin: todo, incluida «Usuarios y roles» · manager (gestor): todo menos usuarios
--   inspector: consulta y cambia el estado de los incidentes · driver: solo «Mi ruta» en la app
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'inspector';
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- «Toda la actividad queda registrada»: ingresos al panel y cambios hechos por el equipo municipal
CREATE TABLE IF NOT EXISTS panel_activity (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(40) NOT NULL,
    detail TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_panel_activity_created ON panel_activity (created_at DESC);
