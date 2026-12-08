import { useEffect, useId, useState } from "react";
import { readThemePreference, setThemePreference, type ThemePreference } from "../../lib/theme";

export function ThemeSelector({ compact = false }: { compact?: boolean }) {
  const id = useId();
  const [value, setValue] = useState(readThemePreference);
  useEffect(() => {
    const update = () => setValue(readThemePreference());
    window.addEventListener("dane-theme-change", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("dane-theme-change", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return (
    <div className={compact ? "shrink-0" : "my-4"}>
      <label htmlFor={id} className={compact ? "sr-only" : "mb-2 block text-sm font-medium"}>
        Apariencia
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => setThemePreference(e.target.value as ThemePreference)}
        className="min-h-11 rounded-xl border border-line bg-surface px-3 text-fg"
      >
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
        <option value="system">Sistema / Telegram</option>
      </select>
      {!compact && (
        <p className="mt-2 text-xs text-muted">Se aplica al instante y se recuerda en este dispositivo.</p>
      )}
    </div>
  );
}
