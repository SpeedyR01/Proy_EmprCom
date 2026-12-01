# Proy_EmprCom — Manual de instalación

---

## 1. Requisitos

- Node.js 20 LTS o superior, con npm.
- Git.
- Una cuenta en Neon (neon.tech) o un PostgreSQL propio con la extensión `postgres_fdw` disponible.
- Un cliente de base de datos (psql o pgAdmin) y, opcionalmente, Postman para probar la API.

## 2. Obtener el código

```
git clone https://github.com/SpeedyR01/Proy_EmprCom.git
cd Proy_EmprCom
```

Estructura relevante: `sql/` (scripts), `backend/` (siete microservicios `ms_*`), `frontend/` (aplicación React), `postman/` (colección y entorno) y `docs/` (documentación).

## 3. Crear las bases de datos

Crea siete bases de datos: `db_catalogo`, `db_identidad`, `db_compras`, `db_inventarios`, `db_transferencias`, `db_ventas` y `db_reportes`. En cada una, abre el SQL Editor (o psql) y ejecuta los scripts en este orden:

1. **Creación:** `sql/Script Creacion/CREACION db_<nombre>.sql`, una base a la vez. La de `db_reportes` se ejecuta después del paso 3.
2. **Datos semilla:** `sql/Datos Semilla/<NOMBRE>.sql` en la base que corresponda (catálogo, identidad, compras, inventarios, transferencias y ventas).
3. **Integración y fragmentación en `db_reportes`:** primero `Conf_Reportes.sql` y luego `CREACION db_reportes.sql`. En `Conf_Reportes.sql` debes reemplazar el host, el nombre de la base, el usuario y la contraseña de cada `CREATE SERVER` y `CREATE USER MAPPING` por los de tus propias bases.
4. **Permisos (opcional):** los scripts de `sql/Roles` en la base de cada microservicio, para crear los roles de PostgreSQL con privilegios mínimos.
5. **Consultas avanzadas (opcional):** `Script_Consultas_Avanzadas.sql` y `Script_Consultas_Avanzadas_1.sql` en `db_reportes`.

Guarda la cadena de conexión de cada base (`DATABASE_URL`), que necesitarás en el siguiente paso.

## 4. Configurar y ejecutar el backend

Cada carpeta `backend/ms_<nombre>` es independiente. Repite estos pasos en las siete:

```
cd backend/ms_identidad
npm install
```

Crea un archivo `.env` en la carpeta del servicio:

```
DATABASE_URL=postgresql://usuario:clave@host/nombre_bd?sslmode=require
JWT_SECRET=un_secreto_largo_igual_en_todos_los_servicios
PORT=4001
```

Iniciar en desarrollo o en producción:

```
npm run dev     # con nodemon
npm start       # node src/server.js
```

| Servicio | Puerto local | Prueba rápida |
| --- | --- | --- |
| ms_identidad | 4001 | http://localhost:4001/ |
| ms_catalogo | 4002 | http://localhost:4002/ |
| ms_compras | 4003 | http://localhost:4003/ |
| ms_inventarios | 4004 | http://localhost:4004/ |
| ms_transferencias | 4005 | http://localhost:4005/ |
| ms_ventas | 4006 | http://localhost:4006/ |
| ms_reportes | 4007 | http://localhost:4007/ |

Cada servicio responde en su ruta raíz con un JSON de estado y, al arrancar, imprime en consola si logró conectarse a su base.

**Contraseñas de los usuarios de prueba.** Los datos semilla traen contraseñas marcadas como marcador de posición. En `backend/ms_identidad`, con el `.env` ya configurado, ejecuta una vez:

```
node src/fix-hashes.js
```

El script asigna la contraseña `demo1234` a todos los usuarios del seed.

## 5. Configurar y ejecutar el frontend

```
cd frontend
npm install
```

Crea `frontend/.env` con las URLs de los servicios (en local, los puertos anteriores):

```
VITE_URL_IDENTIDAD=http://localhost:4001
VITE_URL_CATALOGO=http://localhost:4002
VITE_URL_COMPRAS=http://localhost:4003
VITE_URL_INVENTARIOS=http://localhost:4004
VITE_URL_TRANSFERENCIAS=http://localhost:4005
VITE_URL_VENTAS=http://localhost:4006
VITE_URL_REPORTES=http://localhost:4007
```

Ejecutar y compilar:

```
npm run dev       # servidor de desarrollo (Vite)
npm run build     # genera la carpeta dist para producción
```

## 6. Usuarios de prueba

Contraseña para todos: `demo1234`.

| Usuario | Rol |
| --- | --- |
| atorres | Administrador |
| lgimenez | Comprador |
| pcastro | Bodeguero (también Comprador) |
| sherrera, dmorales, crojas | Vendedor |
| fnunez | Cajero |
| dpardo | Auditor |

## 7. Verificación de la instalación

1. Abre la aplicación, inicia sesión con `sherrera` y comprueba que aparece el panel de vendedor.
2. Arma un carrito, confirma la venta, y entra con `fnunez` para registrar un pago sobre ella.
3. Entra con `dpardo` y revisa que los reportes cargan datos consolidados.
4. Opcional: importa en Postman la colección `postman/API Empresa Comercial.postman_collection.json` (35 peticiones agrupadas por microservicio) y el entorno `Proy_EmprCom - DEV.postman_environment.json`; completa las URLs y las credenciales del entorno y ejecuta primero el login para obtener el token.

## 8. Despliegue en Render

- **Backend (siete Web Services):** repositorio de GitHub, directorio raíz `backend/ms_<nombre>`, comando de compilación `npm install`, comando de inicio `npm start`, y variables de entorno `DATABASE_URL` y `JWT_SECRET`.
- **Frontend (Static Site):** directorio raíz `frontend`, comando de compilación `npm run build`, directorio de publicación `dist`, y las siete variables `VITE_URL_*` apuntando a las URLs públicas de los servicios. Configura una regla de reescritura de cualquier ruta hacia `/index.html` para que las rutas por rol funcionen al recargar.
- Render distingue mayúsculas y minúsculas en los nombres de archivo, por lo que los imports del frontend deben coincidir exactamente con el nombre real del archivo.

## 9. Problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Token inválido o expirado (401) | `JWT_SECRET` distinto entre servicios, o token vencido (dura 8 horas). | Usar el mismo secreto en todos los servicios y volver a iniciar sesión. |
| No tienes permiso para esta acción (403) | El rol del usuario no está permitido en esa ruta. | Entrar con el usuario del rol correcto. |
| Error de CORS o peticiones que fallan | URL con barra al final o servicio caído. | Quitar la barra final de las `VITE_URL_*` y revisar que el servicio responda en la ruta raíz. |
| La contraseña `demo1234` no funciona | No se ejecutó `fix-hashes.js` sobre la base desplegada. | Ejecutarlo con el `DATABASE_URL` de `db_identidad`. |
| Primera carga muy lenta | El servicio gratuito de Render estaba dormido. | Abrir la página unos minutos antes y esperar. |
| Las vistas de reportes salen vacías | Falta `Conf_Reportes.sql` o las credenciales de los servidores foráneos son incorrectas. | Revisar los `CREATE SERVER` y `CREATE USER MAPPING` y volver a importar los esquemas. |
