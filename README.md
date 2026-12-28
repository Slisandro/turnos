# Turnos

Plataforma de reserva de turnos para muchos negocios. "Turnos" es un nombre provisorio.

| Carpeta | Qué es |
|---|---|
| `apps/api` | API en NestJS. Toda la lógica de reservas vive acá |
| `apps/web` | Panel del negocio en React |
| `apps/mobile` | App para clientes, en Expo |
| `packages/shared` | Tipos que comparten las tres |
| `supabase/migrations` | Esquema de la base |

## Puesta en marcha

Necesitás Node 22.12 o más nuevo y pnpm (`npm install -g pnpm`).

1. **Base de datos.** Creá un proyecto en Supabase, abrí el SQL Editor y ejecutá el contenido de
   `supabase/migrations/20261228000000_inicial.sql`.
2. **Variables.** Copiá cada ejemplo y completalo con los datos de tu proyecto:
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   cp apps/mobile/.env.example apps/mobile/.env
   ```
3. **Instalar y arrancar.**
   ```bash
   pnpm install
   pnpm dev          # API en :3000 y panel en :5173
   pnpm dev:mobile   # la app, en otra terminal
   ```

Para tener algo que reservar: creá una cuenta en el panel, después el negocio, un servicio, un profesional y sus horarios.

Si en el celular la app no se conecta, revisá que `EXPO_PUBLIC_API_URL` tenga la IP de tu PC y que los dos estén en la misma red.
Supabase pide confirmar el email por defecto; para desarrollar podés desactivarlo en Authentication.

## Tests

Usan un Postgres descartable en Docker, nunca tu Supabase.

```bash
pnpm test:db   # una vez, levanta la base
pnpm test
```

## Cómo se evitan las reservas dobles

La restricción `turnos_sin_superposicion` impide que un profesional tenga dos turnos activos encimados, aunque lleguen
dos pedidos en el mismo instante. La API traduce ese rechazo a un 409. No la saques.

## Dónde enganchar push y Mercado Pago

`apps/api/src/turnos/eventos.ts` define dos eventos que se emiten cuando el cambio ya está guardado:

```ts
@Injectable()
export class AvisosService {
  @OnEvent(TURNO_CREADO)
  async alCrear({ turnoId }: TurnoCreado) { /* mandar push */ }

  @OnEvent(TURNO_CANCELADO)
  async alCancelar({ turnoId, por }: TurnoCancelado) { /* avisar a la otra parte, devolver la seña */ }
}
```

**Push:** falta una tabla para los tokens de cada dispositivo y una tarea programada para los recordatorios.

**Mercado Pago:** el estado `pendiente` ya existe y ocupa el horario. Para cobrar señas:
1. Crear el turno como `pendiente` en `TurnosService.reservar` (hoy nace `confirmado`).
2. Pasarlo a `confirmado` cuando el webhook confirme el pago. El webhook puede llegar repetido.
3. Agregar un vencimiento: si no pagan en unos minutos, cancelarlo. Sin eso, el horario queda tomado para siempre.

## Falta antes de publicar

- Recuperar contraseña.
- Borrar la cuenta desde la app (lo piden las tiendas) y política de privacidad.
- Un servidor de email propio en Supabase; el que viene incluido es solo para pruebas.
- Sumar empleados al panel: la tabla `miembros` lo contempla, falta la invitación.
- Nombre, íconos e identificadores definitivos en `apps/mobile/app.json`.

## Al cambiar la base

Agregá un archivo nuevo en `supabase/migrations` y actualizá `apps/api/src/db/schema.ts`. Los tests aplican todas las migraciones.
