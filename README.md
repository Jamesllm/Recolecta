# Recolecta+

[![Status](https://img.shields.io/badge/Status-Active-2563EB?style=for-the-badge)](https://github.com/Jamesllm/Recolecta)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![PostGIS](https://img.shields.io/badge/PostGIS-Spatial_Engine-2E8540?style=for-the-badge)](https://postgis.net/)
[![Expo SDK](https://img.shields.io/badge/Expo_SDK-57-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-Cross_Platform-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev/)
[![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-K--Means_ML-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![AWS S3](https://img.shields.io/badge/AWS_S3-Storage-569A31?style=for-the-badge&logo=amazons3&logoColor=white)](https://aws.amazon.com/s3/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

Plataforma integral, distribuida y georreferenciada para la fiscalizacion comunitaria, monitoreo en tiempo real y optimizacion inteligente de rutas de recoleccion de residuos solidos urbanos.

---

## Indice de Contenidos

- [Contexto del Proyecto](#contexto-del-proyecto)
- [Arquitectura del Sistema](#arquitectura-del-sistema)
- [Modulos y Componentes](#modulos-y-componentes)
- [Entregables del Sprint 1](#entregables-del-sprint-1)
- [Levantar todo con Docker](#levantar-todo-con-docker)
- [Requisitos de Infraestructura](#requisitos-de-infraestructura)
- [Guia de Instalacion y Despliegue](#guia-de-instalacion-y-despliegue)
- [Especificacion de la API REST](#especificacion-de-la-api-rest)
- [Motor de Inteligencia Artificial](#motor-de-inteligencia-artificial)
- [Estandares de Seguridad y Calidad](#estandares-de-seguridad-y-calidad)

---

## Contexto del Proyecto

Proyecto desarrollado en el marco de la asignatura **Innovacion y Transformacion Digital** (Periodo Academico 2026-2) en la Universidad Tecnologica del Peru (UTP).

### Equipo de Ingenieria (Grupo 3)

| Rol | Nombre y Apellidos |
|:---|:---|
| Product Owner | Ronal James Llapapasca Montes |
| Scrum Master | Carlos Andres Bustamante Suclupe |
| Lead Developer | Danna Jael Minan Gonzalez |
| Core Developer | Victor Miguel Alonso Reyes Flores |
| QA & Cloud Specialist | Angel Eduardo Salas Bances |

---

## Arquitectura del Sistema

El ecosistema opera bajo un patron de arquitectura desacoplada y orientada a servicios, dividida en cuatro capas especializadas:

```mermaid
graph TD
    subgraph Capa de Usuario
        A1[App Ciudadana Móvil / Web<br/>Expo SDK 57 / React Native]
        A2[Command Center Municipal<br/>Next.js 16 / Tailwind CSS]
    end

    subgraph Capa de Servicios y API
        B1[API REST Gateway<br/>Node.js / Express]
        B2[Middleware de Autenticación<br/>JWT & RBAC]
    end

    subgraph Capa de Analítica e IA
        C1[Microservicio K-Means<br/>Python / Scikit-Learn]
    end

    subgraph Capa de Persistencia y Almacenamiento
        D1[(PostgreSQL 14+ con PostGIS<br/>Índices Espaciales GiST)]
        D2[(Amazon S3 Storage<br/>URLs Firmadas de Fotos)]
    end

    A1 -->|HTTPS / JSON / Multipart| B1
    A2 -->|HTTPS / JSON| B1
    B1 --> B2
    B2 --> D1
    B1 -->|Carga de Fotos| D2
    B1 -->|Procesamiento de Clústeres| C1
    C1 -->|Lectura de Puntos / Asignación| D1
```

---

## Modulos y Componentes

| Modulo | Directorio | Pila Tecnologica | Proposito |
|:---|:---|:---|:---|
| **App Ciudadana** | [`mobile/`](mobile/) | React Native, Expo SDK 57, Expo Router, Leaflet, OpenStreetMap | Registro vecinal, geolocalizacion asistida, captura de evidencia fotografica, consulta de reportes en radio de 500 m. |
| **API Backend** | [`backend/`](backend/) | Node.js 20+, Express, PostgreSQL, PostGIS, JWT, AWS SDK | Logica de negocio central, endpoints transaccionales, consultas espaciales en WGS84 (`SRID 4326`), validacion de ubigeo nacional. |
| **Motor de IA** | [`backend/ai/`](backend/ai/) | Python 3.11+, Scikit-Learn, Pandas, NumPy, Psycopg2 | Clustering espacial K-Means no supervisado de focos criticos y secuenciamiento de paradas de recoleccion. |
| **Centro de Mando** | [`frontend/`](frontend/) | Next.js 16 (App Router), TypeScript, Tailwind CSS, React-Leaflet | Monitoreo operacional de cuadrillas, mapas de calor, tracking de camiones recolectores y administracion de incidentes. |

---

## Entregables del Sprint 1

Periodo de ejecucion: **10 al 17 de octubre de 2026**.

| Historia de Usuario | Descripcion Funcional | Capa de Implementacion |
|:---|:---|:---|
| `US-02` **Reporte de Residuos con Foto y GPS** | Reporte con cuenta o como invitado: captura o seleccion de foto, compresion automatica, geolocalizacion GPS con ajuste manual en mapa y referencia opcional, tipo y tamano del residuo, persistencia en Amazon S3 y PostGIS y codigo de seguimiento. | `mobile/`, `POST /api/reports` |
| `US-03` **Mapa de Puntos Cercanos** | Reportes en un radio de 500 m con marcadores por estado (pendiente, en ruta, resuelto o critico), filtros por estado y hoja de detalle con urgencia, tiempo desde el reporte, confirmaciones de vecinos y acciones «Sigue ahi» y «Reportar otro». | `mobile/`, `GET /api/reports/nearby`, `POST /api/reports/:id/confirm` |
| `US-04` **Panel General y Clusteres** | Indicadores del dia (incidentes abiertos, criticos sin asignar, rutas activas y toneladas recolectadas estimadas), mapa de calor, incidentes recientes, zonas prioritarias con carga estimada y «Optimizar rutas con IA» (K-Means). | `frontend/`, `GET /api/incidents/summary`, `GET /api/clusters`, `POST /api/clusters/run` |

El registro e inicio de sesion del ciudadano (`US-01`) paso al Sprint 2 en la replanificacion del 13 de octubre de 2026; la app ya lo incluye, pero no es requisito para reportar.

### Sprint 2 (cerrado: 42 SP)

Criterios de aceptacion y estado de cada uno: [docs/sprint-2/criterios-aceptacion.md](docs/sprint-2/criterios-aceptacion.md).

| Historia de Usuario | Descripcion Funcional | Capa de Implementacion |
|:---|:---|:---|
| `US-01` **Registro e Inicio de Sesion** | Crear cuenta con ubigeo, iniciar sesion y recuperar la contrasena con un enlace por correo que caduca en 30 minutos. | `mobile/`, `POST /api/password/forgot`, `GET /reset-password` |
| `US-05` **Filtros y Revision de Incidentes** | Busqueda y filtros por categoria, urgencia, estado y periodo; detalle con clúster sugerido y linea de seguimiento; seleccion multiple para cambiar estado o asignar a ruta; «Rechazar» con motivo. | `frontend/`, `PATCH /api/incidents/status` |
| `US-01` **Correo de Bienvenida** | Correo «¡Bienvenido a Recolecta+!» al crear la cuenta (se activa en Configuracion). | `backend/`, `POST /api/register` |
| `US-06` **Avisos sobre mis Reportes** | Aviso en la app (campana y bandeja «Notificaciones») cada vez que cambia el estado de un reporte enviado con cuenta, y correo cuando pasa a «Resuelto». | `mobile/`, `GET /api/notifications` |

**Ampliacion del Sprint 2 · E5 Operacion de la flota** (US-11 a US-16, 29 SP; el sprint pasa de 13 a 42 SP):

| Historia de Usuario | Descripcion Funcional | Capa de Implementacion |
|:---|:---|:---|
| `US-11` **Registrar los Camiones** | Registro de camiones (placa, conductor, capacidad) y estados disponible, en ruta y en mantenimiento. | `frontend/` (Flota), `POST /api/fleet` |
| `US-12` **Asignar y Seguir en Vivo** | Asignar un camion a una zona; ruta por calles desde la base de la flota; mapa en vivo con velocidad, km, paradas numeradas y hora estimada; simulacion si no hay conductor; tipos de mapa. | `frontend/`, `POST /api/fleet/:id/assign`, `GET /api/fleet/live` |
| `US-13` **Modo Kiosko** | Panel general a pantalla completa con el mapa, los camiones en vivo y cuatro indicadores; se abre con `?kiosko=1`. | `frontend/` (Panel general) |
| `US-14` **Acceso del Conductor** | El gestor crea la cuenta del conductor (rol `driver`) con contrasena temporal y la enlaza al camion. | `frontend/` (Flota), `POST /api/fleet/:id/driver-account` |
| `US-15` **Mi Ruta y GPS** | Pantalla «Mi ruta» del conductor: paradas en orden, «Iniciar ruta» y envio de la ubicacion cada 5 s. | `mobile/` (`driver.tsx`), `POST /api/driver/position` |
| `US-16` **Paradas y Fin de Ruta** | «Recogido» en cada parada (resuelve el reporte y avisa al vecino) y «Terminar ruta». | `mobile/`, `POST /api/driver/stops/:id/collect` |

### Sprint 3 (en curso)

| Historia de Usuario | Descripcion Funcional | Capa de Implementacion |
|:---|:---|:---|
| `US-07` **Exportar CSV y Resumen del Dia** | «Exportar CSV» en Incidentes (ID, fecha y hora, direccion, coordenadas, categoria, urgencia, estado, zona) con los filtros aplicados; «Exportar resumen» en el Panel general: resumen operativo del dia imprimible o en PDF y en CSV. | `frontend/` (`/incidents`, `/resumen`), `GET /api/incidents/daily-report` |
| `US-08` **Historial de mis Reportes** | Totales de enviados, resueltos y en proceso; filtros por estado con su cantidad; detalle con linea de seguimiento. | `mobile/` (Mis reportes), `GET /api/reports/mine` |
| `US-09` **Indicadores del Servicio** | Indicadores por periodo con variacion, reportes por categoria (%), ranking de zonas con espera media, cumplimiento frente a la meta (80 %) y «Descargar informe» en CSV. | `frontend/` (`/analytics`), `GET /api/analytics` |
| `US-10` **Ingreso al Panel, Usuarios y Roles** | «Ingresa al panel» con cuenta institucional; roles administrador, gestor e inspector; invitar usuario con contrasena temporal (se cambia al primer ingreso); editar nombre y correo, cambiar rol y desactivar acceso; «Mi perfil» para cambiar el nombre propio; registro de actividad. | `frontend/` (`/login`, Configuracion), `POST /api/panel/login`, `/api/users` |

Prototipo de diseno UI/UX validado: [Prototipo en Figma](https://www.figma.com/proto/ay8UeV1wq2jKnHS90bKZz3/Recolecta-?node-id=25-5&t=aOT8hrXgXpSaUAUk-1).

---

## Levantar todo con Docker

Con [Docker Desktop](https://www.docker.com/products/docker-desktop/) basta un comando para tener la API (con la IA), el panel y la app web. No hace falta instalar Node ni Python. La base de datos es PostgreSQL con PostGIS en [Neon](https://neon.tech), así que no se levanta un contenedor de base.

```bash
cp .env.example .env
```

Completar en `.env` la cadena de conexión de Neon (`DATABASE_URL`) y `JWT_SECRET` (el archivo explica cómo generarlo), y levantar:

```bash
docker compose up --build
```

| Servicio | Dirección | Qué es |
|:---|:---|:---|
| `panel` | http://localhost:3000 | Panel municipal (Next.js) |
| `app` | http://localhost:8081 | App del vecino y del conductor, versión web (Expo + nginx) |
| `api` | http://localhost:4000/api/health | API REST y servicio de IA (K-Means en Python dentro del mismo contenedor) |

- Al arrancar, la API aplica `backend/database/schema.sql` en Neon (activa PostGIS y crea las tablas que falten) y carga el ubigeo; se puede reiniciar sin perder datos.
- Datos de demostración (400 reportes simulados en Chiclayo): `docker compose exec api /opt/venv/bin/python ai/simulate_reports.py --load`. Para borrarlos: `--clear`.
- Para abrir el panel o la app desde un teléfono de la misma red, poner en `.env` `PUBLIC_HOST=` con la IP de la PC y reconstruir con `docker compose up --build`.
- La app nativa (Expo Go en el teléfono) se sigue levantando con `npx expo start` en `mobile/`, con `EXPO_PUBLIC_API_URL=http://<IP de la PC>:4000/api`; la API del contenedor la atiende.
- Antes de levantar los contenedores, detener los servidores de desarrollo que usen los puertos 3000, 4000 u 8081.
- **Primer administrador del panel** (el panel pide iniciar sesion): `docker compose exec api npm run admin:create -- --email admin@muni.gob.pe --name "Nombre Apellido"`. Muestra una contrasena temporal; al ingresar, el panel pide cambiarla. Los demas usuarios se invitan desde Configuracion › Usuarios y roles.
- `docker compose down` los detiene; `docker compose down -v` además borra las fotos guardadas en local (los datos siguen en Neon).

---

## Requisitos de Infraestructura

- **Node.js**: Version 18.0.0 o superior (recomendado 20.x LTS).
- **Python**: Version 3.11 o superior.
- **PostgreSQL**: Version 14 o superior con extension espacial **PostGIS** habilitada.
- **Amazon S3**: Bucket configurado con credenciales de acceso o emulacion compatible S3.
- **Entorno de ejecucion movil**: Expo Go instalado en dispositivo movil fisico (Android o iOS) o emulador de navegador web.

---

## Guia de Instalacion y Despliegue

### 1. Configuracion del Backend y Base de Datos

```bash
# Acceder al directorio backend
cd backend

# Duplicar y configurar variables de entorno
cp .env.example .env

# Instalar dependencias del servidor
npm install

# Inicializar esquema de base de datos, extension PostGIS y ubigeo oficial
npm run db:init

# Iniciar servidor en modo desarrollo
npm run dev
```

El servidor quedara activo en `http://localhost:4000/api`.

### 2. Configuracion de la Aplicacion Movil (Ciudadano)

```bash
# Acceder al directorio mobile
cd mobile

# Configurar direccion IP del servidor
cp .env.example .env

# Instalar paquetes dependientes
npm install

# Iniciar Metro Bundler
npx expo start
```

- Para ejecucion en dispositivo movil: escanear el codigo QR mediante la aplicacion **Expo Go** (ambos dispositivos en la misma red Wi-Fi).
- Para ejecucion web en navegador: presionar la tecla `w` en la consola interactiva de Expo (`http://localhost:8081`).

### 3. Configuracion del Centro de Mando Web (Municipalidad)

```bash
# Acceder al directorio frontend
cd frontend

# Configurar variables locales
cp .env.example .env.local

# Instalar dependencias
npm install

# Iniciar servidor Next.js
npm run dev
```

La consola administrativa estara disponible en `http://localhost:3000`.

### 4. Configuracion del Servicio de Clustering IA

```bash
# Acceder al entorno del modulo de IA
cd backend/ai

# Crear y activar entorno virtual
python -m venv venv
# En Windows:
venv\Scripts\activate
# En Linux/macOS:
source venv/bin/activate

# Instalar dependencias de computo cientifico
pip install -r requirements.txt

# Ejecucion manual del pipeline de agrupamiento
python cluster_service.py -k 3
```

---

## Especificacion de la API REST

### Autenticacion y Territorio

| Metodo | Endpoint | Descripcion | Autenticacion |
|:---|:---|:---|:---:|
| `POST` | `/api/register` | Registro de nuevo ciudadano con ubigeo | No |
| `POST` | `/api/login` | Autenticacion de usuario y emision de token JWT | No |
| `GET` | `/api/me` | Informacion del usuario autenticado | Requerida |
| `POST` | `/api/password/change` | Cambiar la contrasena de la sesion (`{ current_password, new_password }`) | Requerida |
| `POST` | `/api/panel/login` | Ingreso al panel municipal (solo administrador, gestor o inspector activos) | No |
| `GET` | `/api/panel/me` | Usuario de la sesion del panel (rol y si debe cambiar la contrasena temporal) | Panel |
| `PATCH` | `/api/panel/me` | «Mi perfil»: cambiar el nombre propio (`{ full_name }`) | Panel |
| `POST` | `/api/password/forgot` | Envia por correo el enlace para crear una nueva contrasena (caduca en 30 min) | No |
| `POST` | `/api/password/reset` | Guarda la nueva contrasena con el token del enlace | No |
| `GET` | `/reset-password?token=` | Pagina web que abre el enlace del correo | No |
| `GET` | `/api/ubigeo/departamentos` | Catalogo nacional de departamentos | No |
| `GET` | `/api/ubigeo/departamentos/:id/provincias` | Provincias segun departamento | No |
| `GET` | `/api/ubigeo/provincias/:id/distritos` | Distritos segun provincia | No |

### Reportes e Incidentes

| Metodo | Endpoint | Descripcion | Autenticacion |
|:---|:---|:---|:---:|
| `POST` | `/api/reports` | Creacion de reporte georreferenciado con imagen multipart | Cuenta o invitado |
| `GET` | `/api/reports/nearby` | Consulta geoespacial de incidentes en radio metrico (ST_DWithin) | Cuenta o invitado |
| `GET` | `/api/reports/mine` | Reportes de la cuenta y de los enviados como invitado desde el telefono | Cuenta o invitado |
| `GET` | `/api/reports/:id` | Detalle estructurado de un incidente individual | Cuenta o invitado |
| `POST` | `/api/reports/:id/confirm` | Confirmacion «Sigue ahi» de otro vecino | Cuenta o invitado |
| `GET` | `/api/incidents` | Listado consolidado para el panel municipal con filtros | Panel |
| `GET` | `/api/incidents/summary` | Indicadores del dia del panel general | Panel |
| `PATCH` | `/api/incidents/:id/status` | Transicion de estado (`pending`, `assigned`, `resolved` o `rejected` con `reason`); registra el historial y avisa al vecino | Panel |
| `GET` | `/api/incidents/daily-report?date=AAAA-MM-DD` | Resumen operativo del dia (US-07) | Panel |
| `PATCH` | `/api/incidents/status` | Cambio de estado de varios incidentes seleccionados (`{ ids, status }`) | Panel |

### Panel: Rutas, Analisis, Flota y Configuracion

**Panel**: token del panel (`POST /api/panel/login`). Todos los roles consultan; el administrador y el gestor modifican la flota, la configuracion y ejecutan la IA; el inspector cambia el estado de los incidentes; solo el administrador gestiona usuarios. El rol y el estado se leen en cada peticion, asi que un cambio de rol o una cuenta desactivada tienen efecto de inmediato. La ruta por calles usa OSRM sobre OpenStreetMap; `OSRM_URL` en `backend/.env` permite usar un servidor propio.

| Metodo | Endpoint | Descripcion | Autenticacion |
|:---|:---|:---|:---:|
| `GET` | `/api/clusters/:id/route` | Ruta por calles (OSRM) de las paradas pendientes o en ruta del cluster | Panel |
| `GET` | `/api/analytics?days=7\|30\|90` | Indicadores del servicio, serie, categorias, estados y ranking de zonas (US-09) | Panel |
| `GET` `POST` | `/api/fleet` | Camiones de la flota y registro de uno nuevo | Panel |
| `GET` | `/api/fleet/live` | Camiones en ruta en vivo: posicion (GPS del conductor o simulada), salida, tramo recorrido y por recorrer, proxima parada y hora estimada | Panel |
| `PATCH` `DELETE` | `/api/fleet/:id` | Editar estado, conductor o capacidad; eliminar | Panel |
| `POST` | `/api/fleet/:id/assign` `/api/fleet/:id/release` | Asignar el camion a la ruta de un cluster (pasa sus reportes a «En ruta») o liberarlo | Panel |
| `POST` `DELETE` | `/api/fleet/:id/driver-account` | Crear la cuenta del conductor (rol `driver`, devuelve una contrasena temporal una sola vez) o quitarle el acceso | Panel |
| `POST` | `/api/fleet/:id/driver-account/reset` | Nueva contrasena temporal para el conductor | Panel |
| `GET` `POST` | `/api/users` | Usuarios y roles: lista del equipo y conductores; invitar (`{ full_name, email, role }`, devuelve la contrasena temporal) | Panel (administrador) |
| `PATCH` | `/api/users/:id` | Cambiar nombre, correo, rol (`admin`, `manager`, `inspector`) o estado (`active`); el nombre de un conductor se actualiza tambien en su camion | Panel (administrador) |
| `POST` | `/api/users/:id/reset-password` | Nueva contrasena temporal | Panel (administrador) |
| `GET` | `/api/activity` | Registro de actividad del panel (ingresos y cambios) | Panel (administrador) |

### App movil: perfil del conductor («Mi ruta»)

El gestor da acceso al conductor desde Flota; con esa cuenta la app abre «Mi ruta» en lugar de las pestanas del vecino. Al pulsar «Iniciar ruta» el recorrido deja de ser simulado y avanza con el GPS del telefono (se envia cada 5 s solo mientras la ruta esta activa). Con la app en segundo plano el GPS se detiene: para eso hace falta una build propia (development build o APK), no Expo Go.

| Metodo | Ruta | Descripcion | Sesion |
| --- | --- | --- | --- |
| `GET` | `/api/driver/me` | Camion del conductor y su ruta: paradas en orden, tramo recorrido y por recorrer | Si, rol `driver` |
| `POST` | `/api/driver/start` | Inicia la ruta; desde aqui el recorrido usa el GPS del telefono | Si, rol `driver` |
| `POST` | `/api/driver/position` | Ubicacion del telefono `{ latitude, longitude, accuracy?, speed?, heading? }`; avanza el recorrido si esta a menos de 80 m de la ruta | Si, rol `driver` |
| `POST` | `/api/driver/stops/:incidentId/collect` | Parada recogida: el reporte pasa a «Resuelto» y el vecino recibe el aviso | Si, rol `driver` |
| `POST` | `/api/driver/finish` | Termina la ruta; el camion queda disponible | Si, rol `driver` |
| `GET` `PATCH` | `/api/settings` | Parametros de K-Means, reglas de correo y base de la flota | Panel |
| `GET` | `/api/users/summary` | Equipo municipal y resumen de vecinos registrados (sin correos) | Panel |

### Avisos del Vecino

| Metodo | Endpoint | Descripcion | Autenticacion |
|:---|:---|:---|:---:|
| `GET` | `/api/notifications` | Avisos del vecino y cantidad sin leer | Requerida |
| `GET` | `/api/notifications/unread-count` | Cantidad sin leer (campana del mapa) | Requerida |
| `POST` | `/api/notifications/:id/read` | Marca un aviso como leido | Requerida |
| `POST` | `/api/notifications/read-all` | Marca todos los avisos como leidos | Requerida |

### Analitica y Rutas

| Metodo | Endpoint | Descripcion | Autenticacion |
|:---|:---|:---|:---:|
| `GET` | `/api/clusters` | Obtencion de agrupaciones espaciales calculadas | Panel |
| `POST` | `/api/clusters/run` | Disparo bajo demanda del clustering K-Means | Panel |

---

## Motor de Inteligencia Artificial

El servicio ubicado en `backend/ai/cluster_service.py` aplica el algoritmo de aprendizaje no supervisado **K-Means** sobre los reportes en estado `pending`. El modelo vive en `backend/ai/clustering.py`, que comparten el servicio y el notebook de evaluación.

1. **Extraccion**: Consulta a PostgreSQL de los reportes pendientes con su ubicacion y tamaño estimado.
2. **Preparacion**: Conversion de latitud y longitud a metros (proyeccion equirectangular local) y peso de cada reporte = toneladas estimadas segun su tamaño.
3. **Eleccion de K (Sprint 2)**: Si el gestor deja «Automatico (IA)», se entrena un modelo por cada K de 2 a 8 y se usa el de mayor coeficiente de silueta. Tambien puede indicar K a mano.
4. **Persistencia Transaccional**: Registro de la ejecucion (K, modo, silueta y Davies-Bouldin) en `cluster_runs`, de los clústeres en `clusters` y asociacion de cada incidente a su clúster.
5. **Ruta Heuristica**: El panel ordena las paradas de cada clúster por vecino mas cercano a partir del centroide.

### Evaluacion del modelo (APF3)

- `backend/ai/notebooks/evaluacion_kmeans.ipynb`: eleccion de K (codo, silueta y Davies-Bouldin), validacion contra focos conocidos (ARI y tabla foco × clúster), prueba 80/20, comparacion con otras opciones (grados, sin pesos, DBSCAN) y estabilidad con 20 datasets. Las figuras se guardan en `backend/ai/notebooks/figuras/`.
- `backend/ai/simulate_reports.py`: genera `backend/ai/data/reportes_simulados_chiclayo.csv`, 400 reportes **simulados** alrededor de cinco focos inventados en el centro de Chiclayo. Con `--load` los carga en la BD como pendientes (marcados con `device_id = 'simulado-apf3'`) y con `--clear` los borra.

```bash
cd backend/ai
pip install -r requirements-notebook.txt
python simulate_reports.py --load      # datos de prueba en la BD
python cluster_service.py              # K automatico por silueta
python cluster_service.py -k 4         # K fijo
```

---

## Estandares de Seguridad y Calidad

- **Seguridad en Reposo y Transito**: Cifrado de contrasenas mediante `bcrypt` con factor de coste 10, autenticacion stateless con tokens `JWT` firmados con clave HMAC-SHA256 de alta entropia.
- **Rendimiento Geoespacial**: Consultas de proximidad optimizadas con funciones nativas de PostGIS (`ST_DWithin`, `ST_DistanceSphere`) soportadas por indices espaciales de arbol `GiST` sobre la columna `location`.
- **Politicas de CORS Robustas**: Control de acceso a recursos de origen cruzado parametrizado dinamicamente para consumo seguro desde clientes moviles nativos y dominios web autorizados.
- **Almacenamiento Concurrente**: Almacenamiento seguro de objetos multimedia en Amazon S3 mediante el uso de URLs pre-firmadas temporales, evitando la sobrecarga del servidor de aplicaciones.
