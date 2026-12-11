# 12. Extensiones del Proyecto (más allá del mínimo)

| Extensión | Módulo | Prioridad | Estado |
|---|---|---|---|
| Selector de moneda PEN/USD con conversión en servidor y persistencia | M2/M3 | Media | Implementado |
| Verificación isomórfica en vivo (`?iso=1`, hash FNV-1a + comparación de DOM) | M2 | Alta | Implementado |
| Funcionamiento completo sin JavaScript (progressive enhancement) | M2/M4 | Media | Implementado |
| Content-Security-Policy estricta (`script-src 'self'`, sin JS inline) | M1 | Media | Implementado |
| Helpers adicionales `safeUrl`, `json`, `formatDate`, `concat`, `eq` | M1 | Media | Implementado |
| Pluralización (`Intl.PluralRules`) y negociación `Accept-Language` | M2 | Baja | Implementado |
| Productos con textos bilingües en MongoDB | M3 | Media | Implementado |
| Reserva de stock atómica con compensación | M4 | Alta | Implementado |
| Métodos de pago simulados: tarjeta (Luhn, rechazo de prueba), Yape/Plin, contra entrega | M4 | Media | Implementado |
| Prueba E2E en navegador real (`npm run test:e2e`) | M4 | Media | Implementado |
| Docker Compose con healthcheck y servicio de seed | M3 | Baja | Implementado |
| Panel de administración (CRUD de productos) | M3 | Baja | No implementado |
| Autenticación de usuarios e historial de pedidos | M4 | Baja | No implementado |
