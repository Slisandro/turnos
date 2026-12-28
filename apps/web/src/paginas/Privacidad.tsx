import { Link } from 'react-router';

// Borrador: completá VITE_EMAIL_CONTACTO y hacelo revisar antes de publicar.
// El mismo texto está en apps/mobile/src/app/privacidad.tsx
const CONTACTO = import.meta.env.VITE_EMAIL_CONTACTO;

export function Privacidad() {
  return (
    <main className="centro">
      <h1>Política de privacidad</h1>
      <h2>Qué datos guardamos</h2>
      <p>Tu nombre, tu email, tu teléfono y los turnos que reservás.</p>
      <h2>Para qué los usamos</h2>
      <p>Para manejar tu cuenta y tus reservas. No vendemos tus datos.</p>
      <h2>Quién los ve</h2>
      <p>
        Cada negocio en el que reservás ve tu nombre, tu teléfono y los turnos que sacaste ahí. La información se guarda en
        Supabase, nuestro proveedor de base de datos.
      </p>
      <h2>Cómo borrarlos</h2>
      <p>
        Desde Cuenta, en la app, o desde Mi cuenta, en el panel. Se borran tu nombre, tu email y tu teléfono, y se cancelan tus
        próximos turnos. Los turnos pasados quedan en la agenda del negocio sin tus datos.
      </p>
      {CONTACTO && (
        <>
          <h2>Consultas</h2>
          <p>
            Para ver, corregir o borrar tus datos también podés escribir a <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.
          </p>
        </>
      )}
      <Link to="/">Volver</Link>
    </main>
  );
}
