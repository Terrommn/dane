// La recarga se confirma después de activar el worker, incluso si la primera carga todavía no tenía controlador.

import { useRegisterSW } from "virtual:pwa-register/react";
import { useRef, useState } from "react";
import { Button } from "../components/ui/Button";
import { activateWaitingWorker } from "./activateUpdate";

export function UpdatePrompt() {
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
  } = useRegisterSW({
    onRegisteredSW(_url, value) {
      registration.current = value;
    },
    // La librería solo recarga en controlling/isUpdate. La activación puede ocurrir sin ese evento
    // en una primera sesión no controlada; la acción explícita de abajo cubre ambas situaciones.
    onNeedReload() {},
    onRegisterError(e) {
      console.warn("No se pudo registrar el service worker", e);
    },
  });
  if (!needRefresh) return null;
  const update = async () => {
    setUpdating(true);
    setError(null);
    try {
      // useDraft escribe con retardo (~400 ms); conservar el tiempo de guardado antes de salir de la página.
      await new Promise((resolve) => setTimeout(resolve, 600));
      const current = registration.current ?? (await navigator.serviceWorker.getRegistration());
      if (!current) throw new Error("No se encontró la actualización. Vuelve a abrir la app.");
      await activateWaitingWorker(current);
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar. Vuelve a intentarlo.");
      setUpdating(false);
    }
  };
  return (
    <div
      role="status"
      className="fixed inset-x-0 z-50 mx-auto max-w-md rounded-xl border border-line bg-surface p-3 shadow-lg"
      style={{ bottom: "calc(5.5rem + var(--safe-bottom))" }}
    >
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm">
          Hay una nueva versión disponible. Tus borradores se conservan.
        </p>
        <Button variant="secondary" size="sm" disabled={updating} onClick={() => setNeedRefresh(false)}>
          Después
        </Button>
        <Button size="sm" loading={updating} onClick={() => void update()}>
          {updating ? "Actualizando…" : "Actualizar"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
