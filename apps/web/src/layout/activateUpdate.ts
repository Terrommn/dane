/** El envío de SKIP_WAITING no implica que el worker ya esté activo. */
export function activateWaitingWorker(
  registration: ServiceWorkerRegistration,
  timeoutMs = 15000,
): Promise<void> {
  const worker = registration.waiting;
  // Otra pestaña puede haber activado la versión mientras el aviso estaba abierto.
  if (!worker || worker.state === "activated") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      worker.removeEventListener("statechange", changed);
    };
    const changed = () => {
      if (worker.state === "activated") {
        cleanup();
        resolve();
      } else if (worker.state === "redundant") {
        cleanup();
        reject(new Error("La actualización fue reemplazada. Vuelve a intentarlo."));
      }
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("La actualización tardó demasiado. Vuelve a intentarlo."));
    }, timeoutMs);
    worker.addEventListener("statechange", changed);
    try {
      worker.postMessage({ type: "SKIP_WAITING" });
      changed();
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
