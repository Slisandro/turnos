import { useEffect, useRef, type ReactNode } from 'react';

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </label>
  );
}

export function ErrorMsj({ error }: { error: Error | null | undefined }) {
  return error ? (
    <p className="error" role="alert">
      {error.message}
    </p>
  ) : null;
}

export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
    >
      <header>
        <h2>{titulo}</h2>
        <button type="button" className="cerrar" aria-label="Cerrar" onClick={alCerrar}>
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="vacio">
      <h2>{titulo}</h2>
      <p>{children}</p>
    </div>
  );
}
