import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "../../components/ui/Button";
import { ConflictDialog } from "../../components/ui/ConflictDialog";
import { QueryState } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { errorMessage } from "../../lib/errors";
import { useAuth } from "../auth/AuthProvider";
import { HOME_SECTIONS, homeVisible } from "./homePreferences";
import { type Settings, type SettingsPatch, useSaveSettings, useSettings } from "./settingsApi";
import { ThemeSelector } from "./ThemeSelector";
import "./personal-settings.css";

export function PersonalSettingsButton() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const settings = useSettings();
  const { me } = useAuth();
  const { save, saving, conflict, resolve, dismissConflict } = useSaveSettings();
  const toast = useToast();
  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    if (!open) {
      dialog.close();
      return;
    }
    dialog.showModal();
    const position = () => {
      const b = trigger.current?.getBoundingClientRect();
      if (!b) return;
      // Layout dimensions stay stable while the opening animation scales the panel.
      const box = { width: dialog.offsetWidth, height: dialog.offsetHeight };
      dialog.style.left = `${Math.max(16, Math.min(b.right - box.width, innerWidth - box.width - 16))}px`;
      dialog.style.top = `${Math.max(16, Math.min(b.bottom + 12, innerHeight - box.height - 16))}px`;
    };
    position();
    let animation: Animation | undefined;
    const b = trigger.current?.getBoundingClientRect();
    if (b && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const r = dialog.getBoundingClientRect();
      animation = dialog.animate(
        [
          {
            transform: `translate(${b.left - r.left}px,${b.top - r.top}px) scale(${b.width / r.width},${b.height / r.height})`,
            opacity: 0.25,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 440, easing: "cubic-bezier(.2,.75,.25,1)" },
      );
    }
    const observer = new ResizeObserver(position);
    observer.observe(dialog);
    window.addEventListener("resize", position);
    return () => {
      animation?.cancel();
      observer.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [open]);
  const close = () => {
    if (!saving) setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="personal-settings-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        Mi configuración
      </button>
      <dialog
        ref={panel}
        aria-labelledby={title}
        className="personal-settings-dialog"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClose={() => setOpen(false)}
      >
        {open && (
          <>
            <header>
              <div>
                <p className="text-xs uppercase tracking-widest text-muted">Tu espacio, a tu manera</p>
                <h2 id={title}>Mi configuración</h2>
              </div>
              <button
                type="button"
                className="personal-settings-close"
                aria-label="Cerrar configuración"
                disabled={saving}
                onClick={close}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </header>
            <p className="mb-4 text-sm text-muted">
              {me?.user.display_name ? `Cuenta de ${me.user.display_name}. ` : ""}Estos ajustes solo cambian
              tu cuenta y se comparten entre tus dispositivos.
            </p>
            <ThemeSelector />
            <QueryState query={settings} loadingRows={3}>
              {(s) => (
                <Preferences
                  key={s.version}
                  settings={s}
                  saving={saving}
                  save={async (patch) => {
                    await save(patch);
                    toast.show("Preferencias guardadas", { tone: "ok" });
                    setOpen(false);
                  }}
                />
              )}
            </QueryState>
            <div className="personal-settings-links">
              <Link to="/rutina" onClick={close}>
                Configurar mi mañana
              </Link>
              <Link to="/ajustes" onClick={close}>
                Ver todos los ajustes
              </Link>
            </div>
          </>
        )}
      </dialog>
      {conflict && (
        <ConflictDialog
          open
          mine={conflict.patch as Record<string, unknown>}
          theirs={conflict.current as unknown as Record<string, unknown>}
          onClose={dismissConflict}
          onResolve={(r) => {
            void resolve(r).catch((e) => toast.show(errorMessage(e), { tone: "error" }));
          }}
        />
      )}
    </>
  );
}
function Preferences({
  settings,
  save,
  saving,
}: {
  settings: Settings;
  save: (patch: SettingsPatch) => Promise<void>;
  saving: boolean;
}) {
  const [modules, setModules] = useState((settings.modules ?? {}) as Record<string, boolean>);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        void save({ modules: modules as never }).catch((e) => setError(errorMessage(e)));
      }}
    >
      <fieldset disabled={saving} className="personal-settings-options">
        <legend className="sr-only">Secciones de mi inicio</legend>
        {HOME_SECTIONS.map(({ key, label }) => (
          <label key={key}>
            <span>{label}</span>
            <input
              type="checkbox"
              checked={homeVisible(modules, key)}
              onChange={(e) => setModules({ ...modules, [key]: e.target.checked })}
            />
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="mt-4" loading={saving}>
        Guardar mi inicio
      </Button>
    </form>
  );
}
