import { afterEach, describe, expect, it, vi } from "vitest";
import { activateWaitingWorker } from "./activateUpdate";

class WaitingWorker extends EventTarget {
  state: ServiceWorkerState = "installed";
  postMessage = vi.fn();
  transition(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}
const registration = (worker: WaitingWorker | null) =>
  ({ waiting: worker }) as unknown as ServiceWorkerRegistration;
afterEach(() => vi.useRealTimers());
describe("activación de actualizaciones", () => {
  it("espera a activated aunque no exista controlador en la página", async () => {
    const worker = new WaitingWorker();
    const settled = vi.fn();
    const pending = activateWaitingWorker(registration(worker)).then(settled);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    worker.transition("activating");
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    worker.transition("activated");
    await pending;
    expect(settled).toHaveBeenCalledOnce();
  });
  it("permite recargar si otra pestaña ya activó la actualización", async () => {
    await expect(activateWaitingWorker(registration(null))).resolves.toBeUndefined();
  });
  it("informa si un worker fue reemplazado", async () => {
    const worker = new WaitingWorker();
    const pending = activateWaitingWorker(registration(worker));
    worker.transition("redundant");
    await expect(pending).rejects.toThrow("reemplazada");
  });
  it("informa si el worker no responde, sin dejar una espera infinita", async () => {
    vi.useFakeTimers();
    const worker = new WaitingWorker();
    const assertion = expect(activateWaitingWorker(registration(worker), 100)).rejects.toThrow(
      "tardó demasiado",
    );
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });
  it("propaga un fallo de envío para permitir reintentar", async () => {
    const worker = new WaitingWorker();
    worker.postMessage.mockImplementation(() => {
      throw new Error("envío fallido");
    });
    await expect(activateWaitingWorker(registration(worker))).rejects.toThrow("envío fallido");
  });
});
