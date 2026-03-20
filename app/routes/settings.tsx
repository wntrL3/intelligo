import { type LoaderFunctionArgs, type ActionFunctionArgs, redirect, Link } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { requireUser } from "~/lib/auth.server";
import { resetAllUserProgress, deleteUserAccount } from "~/lib/db.server";
import { getThemeFromRequest, createThemeCookieHeader, clearSessionCookieHeader } from "~/lib/session.server";
import { Header } from "~/components/header";

export async function loader({ request }: LoaderFunctionArgs) {
  const { user } = await requireUser(request);
  const theme = getThemeFromRequest(request);
  return { user, theme };
}

export async function action({ request }: ActionFunctionArgs) {
  const { user } = await requireUser(request);
  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();

  if (intent === "setTheme") {
    const theme = formData.get("theme")?.toString() ?? "system";
    return new Response(JSON.stringify({ ok: true, theme }), {
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": createThemeCookieHeader(theme),
      },
    });
  }

  if (intent === "resetProgress") {
    await resetAllUserProgress(user.$id);
    return { ok: true, reset: true };
  }

  if (intent === "deleteAccount") {
    await deleteUserAccount(user.$id);
    return redirect("/login", {
      headers: { "Set-Cookie": clearSessionCookieHeader() },
    });
  }

  return { ok: true };
}

function ThemeToggle({ current }: { current: string }) {
  const fetcher = useFetcher();

  const pending = fetcher.formData?.get("theme")?.toString();
  const active = pending ?? current;

  function setTheme(theme: string) {
    // Sofort DOM updaten
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    } else if (theme === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.style.colorScheme = "light";
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", prefersDark);
      document.documentElement.style.colorScheme = prefersDark ? "dark" : "light";
    }

    fetcher.submit(
      { intent: "setTheme", theme },
      { method: "post" }
    );
  }

  const options = [
    { value: "light", label: "Hell", icon: SunIcon },
    { value: "system", label: "System", icon: MonitorIcon },
    { value: "dark", label: "Dunkel", icon: MoonIcon },
  ];

  return (
    <div className="flex gap-1 p-1 glass-card rounded-xl">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
            active === value
              ? "bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm"
              : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
          }`}
        >
          <Icon />
          {label}
        </button>
      ))}
    </div>
  );
}

function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25A2.25 2.25 0 0 1 5.25 3h13.5A2.25 2.25 0 0 1 21 5.25Z" />
    </svg>
  );
}

export default function SettingsPage() {
  const { user, theme } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const firstName = user.name?.split(" ")[0] || user.email.split("@")[0];

  const actionData = fetcher.data as Record<string, any> | undefined;
  const justReset = actionData?.reset === true;

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c]">
      <Header firstName={firstName} email={user.email} />

      <main className="max-w-xl mx-auto px-4 py-8 space-y-6">
        {/* Back */}
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-500 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          Zurück
        </Link>

        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Einstellungen</h1>

        {/* Profil */}
        <div className="glass-card rounded-2xl p-5 space-y-1">
          <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">Profil</h2>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 text-lg font-semibold">
              {firstName[0].toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white text-sm">{user.name || firstName}</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">{user.email}</p>
            </div>
          </div>
        </div>

        {/* Darstellung */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Darstellung</h2>
          <ThemeToggle current={theme} />
        </div>

        {/* Fortschritt */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Lernfortschritt</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Setzt alle abgehakten Inhalte und bestandenen Tests auf Null zurück.
          </p>

          {justReset && (
            <div className="flex items-center gap-2 bg-green-500/10 text-green-600 dark:text-green-400 rounded-xl px-4 py-2.5 text-sm font-medium">
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
              Fortschritt wurde zurückgesetzt.
            </div>
          )}

          <fetcher.Form method="post" onSubmit={(e) => {
            if (!confirm("Deinen gesamten Fortschritt wirklich zurücksetzen? Das kann nicht rückgängig gemacht werden.")) {
              e.preventDefault();
            }
          }}>
            <input type="hidden" name="intent" value="resetProgress" />
            <button
              type="submit"
              className="glass-card inline-flex items-center gap-2 text-sm font-medium text-orange-600 dark:text-orange-400 px-4 py-2.5 rounded-xl hover:bg-orange-500/5 transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
              </svg>
              Gesamten Fortschritt zurücksetzen
            </button>
          </fetcher.Form>
        </div>

        {/* Gefahrenzone */}
        <div className="glass-card rounded-2xl p-5 space-y-4 !border-red-500/15">
          <h2 className="text-xs font-semibold text-red-500 dark:text-red-400 uppercase tracking-wide">Gefahrenzone</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Dein Account und alle zugehörigen Daten werden unwiderruflich gelöscht.
          </p>
          <fetcher.Form method="post" onSubmit={(e) => {
            if (!confirm("Account wirklich löschen? Alle Daten gehen verloren und können nicht wiederhergestellt werden.")) {
              e.preventDefault();
            }
          }}>
            <input type="hidden" name="intent" value="deleteAccount" />
            <button
              type="submit"
              className="glass-card inline-flex items-center gap-2 text-sm font-medium text-red-500 dark:text-red-400 px-4 py-2.5 rounded-xl hover:bg-red-500/5 !border-red-500/15 transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
              </svg>
              Account löschen
            </button>
          </fetcher.Form>
        </div>
      </main>
    </div>
  );
}
