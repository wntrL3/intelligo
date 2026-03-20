import { type ActionFunctionArgs, redirect, Form, useActionData } from "react-router";
import { createAdminClient } from "~/lib/appwrite.server";
import { createSessionCookieHeader } from "~/lib/session.server";
import { ID } from "node-appwrite";

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const firstName = formData.get("firstName")?.toString();
  const lastName = formData.get("lastName")?.toString();
  const email = formData.get("email")?.toString();
  const password = formData.get("password")?.toString();

  if (!firstName || !lastName || !email || !password) {
    return { error: "Bitte fülle alle Felder aus." };
  }

  const name = `${firstName} ${lastName}`;

  try {
    const { account: adminAccount } = createAdminClient();
    await adminAccount.create({ userId: ID.unique(), email, password, name });

    const { account } = createAdminClient();
    const session = await account.createEmailPasswordSession({ email, password });

    return redirect("/", {
      headers: { "Set-Cookie": createSessionCookieHeader(session.secret) },
    });
  } catch (err: any) {
    return { error: err.message };
  }
}

export default function Signup() {
  const data = useActionData<typeof action>();

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c] flex items-center justify-center p-4">
      {/* Subtle background blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-200/30 dark:bg-blue-900/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-indigo-200/20 dark:bg-indigo-900/10 rounded-full blur-[120px]" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 shadow-lg shadow-blue-500/20 mb-4">
            <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Intelligo</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Dein persönlicher Lernbegleiter</p>
        </div>

        {/* Card */}
        <div className="glass-card rounded-3xl p-8">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-1 tracking-tight">Konto erstellen</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Starte kostenlos – keine Kreditkarte nötig.</p>

          {data?.error && (
            <div className="flex items-start gap-3 bg-red-500/8 dark:bg-red-500/10 border border-red-500/15 text-red-600 dark:text-red-400 text-sm rounded-2xl px-4 py-3 mb-5">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
              </svg>
              {data.error}
            </div>
          )}

          <Form method="post" className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Vorname
                </label>
                <input
                  id="firstName"
                  name="firstName"
                  type="text"
                  placeholder="Max"
                  required
                  className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 text-sm transition-all"
                />
              </div>
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Nachname
                </label>
                <input
                  id="lastName"
                  name="lastName"
                  type="text"
                  placeholder="Mustermann"
                  required
                  className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 text-sm transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                E-Mail-Adresse
              </label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="name@beispiel.de"
                required
                className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 text-sm transition-all"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Passwort
              </label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Mindestens 8 Zeichen"
                required
                className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 text-sm transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 active:from-blue-600 active:to-blue-700 text-white font-semibold text-sm py-2.5 rounded-xl transition-all shadow-md shadow-blue-500/20 mt-2"
            >
              Kostenlos registrieren
            </button>
          </Form>
        </div>

        <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-6">
          Bereits ein Konto?{" "}
          <a href="/login" className="text-blue-500 dark:text-blue-400 font-medium hover:underline">
            Anmelden
          </a>
        </p>
      </div>
    </div>
  );
}
