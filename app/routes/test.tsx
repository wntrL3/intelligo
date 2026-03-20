import { useState, useRef } from "react";
import {
  type LoaderFunctionArgs,
  type ActionFunctionArgs,
  useLoaderData,
  useFetcher,
  Link,
  redirect,
} from "react-router";
import { requireUser } from "~/lib/auth.server";
import { getTopicById } from "~/lib/topics";
import {
  getSubchapter,
  getTestBySubchapter,
  createTest,
  updateTest,
  deleteTest,
  getTestResult,
  saveTestResult,
  uploadFile,
  getFileUrl,
} from "~/lib/db.server";
import { Header } from "~/components/header";
import { LatexText } from "~/components/latex-text";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { user, isAdmin } = await requireUser(request);
  const topic = getTopicById(params.topicId!);
  if (!topic) throw new Response("Thema nicht gefunden", { status: 404 });

  const subchapter = await getSubchapter(params.subchapterId!);
  const test = await getTestBySubchapter(params.subchapterId!);

  let passed = false;
  if (test) {
    passed = await getTestResult(user.$id, params.subchapterId!);
  }

  return { user, isAdmin, topic, subchapter, test, passed };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { user, isAdmin } = await requireUser(request);
  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();
  const subchapterId = params.subchapterId!;

  // Antwort prüfen — für alle User
  if (intent === "submitAnswer") {
    const answer = formData.get("answer")?.toString();
    const testId = formData.get("testId")?.toString();
    if (!answer || !testId) return { error: "Bitte gib eine Antwort ein." };

    const test = await getTestBySubchapter(subchapterId);
    if (!test) return { error: "Test nicht gefunden." };

    const userAnswer = parseFloat(answer);
    if (isNaN(userAnswer)) return { error: "Bitte gib eine gültige Zahl ein." };

    const passed = Math.abs(userAnswer - (test.correctAnswer as number)) < 0.001;
    await saveTestResult(user.$id, testId, subchapterId, passed);
    return { passed, wrong: !passed };
  }

  // Ab hier nur Admin
  if (!isAdmin) throw new Response("Nicht erlaubt", { status: 403 });

  if (intent === "createTest") {
    const questionText = formData.get("questionText")?.toString() ?? "";
    const correctAnswer = parseFloat(formData.get("correctAnswer")?.toString() ?? "");
    if (isNaN(correctAnswer)) return { error: "Korrekte Antwort muss eine Zahl sein." };

    let questionImageUrl = "";
    const file = formData.get("questionImage") as File | null;
    if (file && file.size > 0) {
      const fileId = await uploadFile(file);
      questionImageUrl = getFileUrl(fileId);
    }

    await createTest(subchapterId, questionText, questionImageUrl, correctAnswer);
    return { ok: true };
  }

  if (intent === "updateTest") {
    const testId = formData.get("testId")?.toString();
    if (!testId) return { error: "Test-ID fehlt." };

    const questionText = formData.get("questionText")?.toString() ?? "";
    const correctAnswer = parseFloat(formData.get("correctAnswer")?.toString() ?? "");
    if (isNaN(correctAnswer)) return { error: "Korrekte Antwort muss eine Zahl sein." };

    const data: { questionText: string; correctAnswer: number; questionImageUrl?: string } = {
      questionText,
      correctAnswer,
    };

    const file = formData.get("questionImage") as File | null;
    if (file && file.size > 0) {
      const fileId = await uploadFile(file);
      data.questionImageUrl = getFileUrl(fileId);
    }

    await updateTest(testId, data);
    return { ok: true };
  }

  if (intent === "deleteTest") {
    const testId = formData.get("testId")?.toString();
    if (testId) await deleteTest(testId);
    return redirect(`/topic/${params.topicId}/${subchapterId}`);
  }

  return { ok: true };
}

export default function TestPage() {
  const { user, isAdmin, topic, subchapter, test, passed } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const firstName = user.name?.split(" ")[0] || user.email.split("@")[0];
  const [editing, setEditing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const actionData = fetcher.data as Record<string, any> | undefined;
  const justPassed = actionData?.passed === true;
  const justWrong = actionData?.wrong === true;
  const showPassed = passed || justPassed;

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c]">
      <Header firstName={firstName} email={user.email} />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Breadcrumb */}
        <Link
          to={`/topic/${topic.id}/${subchapter.$id}`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-500 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          {subchapter.title}
        </Link>

        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Test</h1>

        {/* ── Admin: Test erstellen / bearbeiten ────────────── */}
        {isAdmin && !test && (
          <fetcher.Form
            method="post"
            encType="multipart/form-data"
            className="glass-card rounded-2xl !border-dashed !border-black/[0.08] dark:!border-white/[0.08] p-6 space-y-4"
          >
            <input type="hidden" name="intent" value="createTest" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white tracking-tight">Test erstellen</h2>

            {actionData?.error && (
              <p className="text-sm text-red-500">{actionData.error}</p>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Frage (Text)</label>
              <textarea
                name="questionText"
                rows={3}
                placeholder="Frage eingeben..."
                className="glass-input w-full px-4 py-3 rounded-xl text-gray-900 dark:text-white text-sm transition-all resize-y"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Frage (Bild, optional)</label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="glass-card glass-card-hover inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z" />
                </svg>
                Bild auswählen
              </button>
              <input ref={fileInputRef} type="file" name="questionImage" accept="image/*" className="hidden" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Korrekte Antwort (Zahl)</label>
              <input
                name="correctAnswer"
                type="number"
                step="any"
                required
                placeholder="z.B. 42"
                className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white text-sm transition-all"
              />
            </div>

            <button
              type="submit"
              className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all"
            >
              Test erstellen
            </button>
          </fetcher.Form>
        )}

        {isAdmin && test && editing && (
          <fetcher.Form
            method="post"
            encType="multipart/form-data"
            className="glass-card rounded-2xl p-6 space-y-4"
            onSubmit={() => setEditing(false)}
          >
            <input type="hidden" name="intent" value="updateTest" />
            <input type="hidden" name="testId" value={test.$id} />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white tracking-tight">Test bearbeiten</h2>

            {actionData?.error && (
              <p className="text-sm text-red-500">{actionData.error}</p>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Frage (Text)</label>
              <textarea
                name="questionText"
                rows={3}
                defaultValue={test.questionText as string}
                className="glass-input w-full px-4 py-3 rounded-xl text-gray-900 dark:text-white text-sm transition-all resize-y"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Neues Bild (optional)</label>
              <input type="file" name="questionImage" accept="image/*" className="text-sm text-gray-600 dark:text-gray-400" />
              {test.questionImageUrl && (
                <p className="text-xs text-gray-400 mt-1">Aktuelles Bild bleibt erhalten, wenn kein neues hochgeladen wird.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Korrekte Antwort (Zahl)</label>
              <input
                name="correctAnswer"
                type="number"
                step="any"
                required
                defaultValue={test.correctAnswer as number}
                className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white text-sm transition-all"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all"
              >
                Speichern
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
              >
                Abbrechen
              </button>
            </div>
          </fetcher.Form>
        )}

        {isAdmin && test && !editing && (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="glass-card glass-card-hover inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
            >
              Test bearbeiten
            </button>
            <fetcher.Form method="post" onSubmit={(e) => {
              if (!confirm("Test und alle Ergebnisse löschen?")) e.preventDefault();
            }}>
              <input type="hidden" name="intent" value="deleteTest" />
              <input type="hidden" name="testId" value={test.$id} />
              <button
                type="submit"
                className="glass-card inline-flex items-center gap-1.5 text-red-500 dark:text-red-400 text-sm font-medium px-4 py-2 rounded-xl hover:bg-red-500/5 transition-all"
              >
                Test löschen
              </button>
            </fetcher.Form>
          </div>
        )}

        {/* ── User: Test beantworten ─────────────────────────── */}
        {test && (
          <div className={`glass-card rounded-2xl p-6 space-y-5 ${showPassed ? "ring-1 ring-green-500/30 !bg-green-50/60 dark:!bg-green-950/20" : ""}`}>
            {/* Frage */}
            {(test.questionText as string) && (
              <p className="text-gray-900 dark:text-white text-sm leading-relaxed whitespace-pre-wrap">
                <LatexText content={test.questionText as string} />
              </p>
            )}
            {(test.questionImageUrl as string) && (
              <img
                src={test.questionImageUrl as string}
                alt="Aufgabe"
                className="w-full rounded-xl"
                loading="lazy"
              />
            )}

            {/* Bestanden */}
            {showPassed && (
              <div className="flex items-center gap-3 bg-green-500/10 text-green-600 dark:text-green-400 rounded-2xl px-4 py-3">
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
                <span className="text-sm font-semibold">Richtig! Test bestanden.</span>
              </div>
            )}

            {/* Falsch */}
            {justWrong && !justPassed && (
              <div className="flex items-center gap-3 bg-red-500/8 text-red-500 dark:text-red-400 rounded-2xl px-4 py-3">
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
                <span className="text-sm font-medium">Leider falsch. Versuche es nochmal.</span>
              </div>
            )}

            {/* Antwort-Formular (nur wenn noch nicht bestanden) */}
            {!showPassed && (
              <fetcher.Form method="post" className="flex gap-3 items-end">
                <input type="hidden" name="intent" value="submitAnswer" />
                <input type="hidden" name="testId" value={test.$id} />
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Deine Antwort</label>
                  <input
                    name="answer"
                    type="number"
                    step="any"
                    required
                    placeholder="Zahl eingeben..."
                    className="glass-input w-full px-4 py-2.5 rounded-xl text-gray-900 dark:text-white text-sm transition-all"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all shrink-0"
                >
                  Antwort prüfen
                </button>
              </fetcher.Form>
            )}
          </div>
        )}

        {/* Kein Test */}
        {!test && !isAdmin && (
          <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">
            Für dieses Unterkapitel gibt es noch keinen Test.
          </p>
        )}

        {/* Zurück zur Übersicht */}
        <Link
          to={`/topic/${topic.id}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-500 transition-colors mt-4"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          Zurück zur Übersicht
        </Link>
      </main>
    </div>
  );
}
