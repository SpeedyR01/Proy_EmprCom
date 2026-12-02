# Proy_EmprCom — Conclusiones y extensiones

---

## 1. Conclusiones

- El proyecto cumple el objetivo de integrar compras, inventarios, transferencias, ventas, pagos y devoluciones en un modelo coherente, normalizado hasta 3FN, con restricciones de integridad (llaves, unicidad, `NOT NULL` y `CHECK`) que protegen la calidad de los datos.
- La arquitectura de siete microservicios con una base de datos por servicio demuestra la separación de responsabilidades y el trabajo con datos distribuidos: cada servicio puede evolucionar su esquema sin afectar a los demás, y la integridad entre servicios se resuelve a nivel de aplicación, como en un sistema real.
- `postgres_fdw` resuelve el problema de las consultas consolidadas sin duplicar los datos operativos, y las vistas del esquema `reportes` entregan indicadores de negocio (existencias, cartera, rendimiento de ventas, cumplimiento de proveedores) con una sola consulta.
- La fragmentación horizontal por sede con `PARTITION BY LIST` y las vistas `UNION ALL` permiten consultar por sede o de forma global sin cambiar el código de la aplicación, con cobertura completa gracias a la partición por defecto y sin solapamiento entre fragmentos.
- El control de acceso en dos capas (JWT y roles en el backend, y privilegios mínimos en PostgreSQL) hace que cada rol vea y modifique solo lo que le corresponde, y el frontend por roles lo refleja en cada panel.
- La aplicación completa está desplegada y puede reproducirse desde cero siguiendo el manual de instalación, con usuarios de prueba para cada rol.
- Limitaciones actuales: las reglas que involucran varias filas dependen de la lógica de aplicación; los fragmentos son una copia cargada y no se refrescan solos; el diseño visual del frontend es temporal, basado en una plantilla de Figma; y los datos de prueba son pocos frente a los de un entorno real.

---

## 2. Extensiones y trabajo futuro

### 2.1 Datos y distribución

- Automatizar el refresco de los fragmentos (disparadores, tareas programadas o vistas materializadas) para que reflejen los cambios sin volver a cargarlos.
- Mover la fragmentación a las bases operativas, de modo que cada sede mantenga su fragmento localmente y la vista global se arme solo para reportes.
- Añadir índices y analizar los planes de consulta (`EXPLAIN ANALYZE`) sobre las vistas más pesadas, y ampliar el volumen de datos de prueba para medir el rendimiento.
- Pasar la validación de las reglas entre servicios a mecanismos más robustos: transacciones distribuidas o el patrón saga, y mensajería asíncrona con eventos (por ejemplo, venta confirmada que descuenta stock).

### 2.2 Backend y arquitectura

- Incorporar un API Gateway que centralice la autenticación, el enrutamiento y los límites de uso, en lugar de que el frontend llame a cada servicio.
- Empaquetar los servicios con Docker y orquestarlos con Docker Compose para levantar todo el sistema con un solo comando.
- Documentar la API con OpenAPI/Swagger y automatizar las pruebas de integración (hoy cubiertas con la colección de Postman) en un flujo de integración continua.
- Agregar registro estructurado, monitoreo y chequeos de salud para detectar servicios caídos.

### 2.3 Seguridad

- Retirar del repositorio cualquier credencial incrustada en los scripts (por ejemplo, las del archivo `Conf_Reportes.sql`), rotarlas y leerlas desde variables de entorno o un gestor de secretos.
- Usar certificados SSL verificados en las conexiones a la base de datos (hoy se acepta cualquier certificado) y restringir CORS a los dominios del frontend.
- Guardar la sesión en cookies `httpOnly` en lugar de `localStorage`, y añadir renovación de tokens, límite de intentos de login y auditoría de las operaciones de escritura.

### 2.4 Frontend y producto

- Definir la identidad visual final (colores, tipografías y ajustes por pantalla) a partir de la plantilla de Figma actual y revisar la adaptación a móviles.
- Añadir paginación, filtros y exportación de reportes a Excel o PDF, y gráficos para los indicadores del auditor.
- Notificaciones de productos bajo el mínimo y de transferencias en tránsito, y un panel de gerencia con indicadores consolidados por sede.
- Nuevos módulos de negocio: facturación electrónica, programa de fidelización de clientes y predicción de demanda a partir del historial de ventas.

---

## 3. Limitaciones
1. **Consistencia eventual entre servicios:** al no haber transacciones ACID
   entre bases distintas, una operación que cruza servicios (venta → stock) se
   orquesta con llamadas HTTP; si una falla a mitad, puede requerir
   compensación manual. No hay un mecanismo de saga completo.

2. **Dependencia del plan gratuito:** en Render los servicios "duermen" tras
   inactividad (cold start de ~30-60s) y Neon limita conexiones (errores 429
   bajo carga). Es suficiente para demostración, no para producción real.

3. **Reportes acoplados al FDW:** si cambia el host o las credenciales de un
   servidor, hay que reconfigurar los foreign servers de db_reportes.

4. **Integridad cruzada en la aplicación:** las referencias entre servicios
   (ej. id_producto en una venta) dependen de que el backend valide; no hay FK
   que lo garantice a nivel de base.

5. **Cliente no autenticado:** el cliente es solo un registro; no inicia sesión.
   Un portal de autoservicio para clientes queda fuera del alcance.
