import {
  type LoaderFunctionArgs,
  type ActionFunctionArgs,
  useLoaderData,
  useNavigation,
  Form,
  Link,
} from "react-router";
import { useEffect, useRef } from "react";
import { requireUser } from "~/lib/auth.server";
import { getTopicById, topics } from "~/lib/topics";
import { getSubchapters, getBlocks, createSubchapter, deleteSubchapter, getCompletionCounts, getTestExistence, getTestResultsForSubchapters } from "~/lib/db.server";
import { Header } from "~/components/header";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { user, isAdmin } = await requireUser(request);
  const topic = getTopicById(params.topicId!);
  if (!topic) throw new Response("Thema nicht gefunden", { status: 404 });

  const subchapters = await getSubchapters(topic.id);
  const subchapterIds = subchapters.map((s) => s.$id);

  // Blöcke, Completions, Tests parallel laden
  const [blockCounts, completionCounts, testExistence, testResults] = await Promise.all([
    Promise.all(
      subchapters.map(async (sub) => {
        try {
          const blocks = await getBlocks(sub.$id);
          return { id: sub.$id, count: blocks.length };
        } catch {
          return { id: sub.$id, count: 0 };
        }
      })
    ),
    getCompletionCounts(user.$id, subchapterIds).catch(() => [] as { id: string; count: number }[]),
    getTestExistence(subchapterIds).catch(() => [] as { id: string; hasTest: boolean }[]),
    getTestResultsForSubchapters(user.$id, subchapterIds).catch(() => [] as { id: string; passed: boolean }[]),
  ]);

  return { user, isAdmin, topic, subchapters, blockCounts, completionCounts, testExistence, testResults };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { isAdmin } = await requireUser(request);
  if (!isAdmin) throw new Response("Nicht erlaubt", { status: 403 });

  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "addSubchapter") {
    const title = formData.get("title")?.toString();
    if (title) await createSubchapter(params.topicId!, title);
  }

  if (intent === "deleteSubchapter") {
    const id = formData.get("subchapterId")?.toString();
    if (id) await deleteSubchapter(id);
  }

  return { ok: true };
}

export default function TopicPage() {
  const { user, isAdmin, topic, subchapters, blockCounts, completionCounts, testExistence, testResults } = useLoaderData<typeof loader>();
  const firstName = user.name?.split(" ")[0] || user.email.split("@")[0];
  const navigation = useNavigation();
  const formRef = useRef<HTMLFormElement>(null);

  // Formular nach erfolgreichem Erstellen zurücksetzen
  useEffect(() => {
    if (navigation.state === "idle") {
      formRef.current?.reset();
    }
  }, [navigation.state]);

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c]">
      <Header firstName={firstName} email={user.email} />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Back */}
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-500 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          Zurück zur Übersicht
        </Link>

        {/* Topic header */}
        <div className="flex items-center gap-4">
          <div className="text-4xl w-16 h-16 flex items-center justify-center glass-card rounded-2xl">
            {topic.icon}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{topic.title}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{topic.description}</p>
          </div>
        </div>

        {/* Subchapter list */}
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white tracking-tight">Unterkapitel</h2>

          {subchapters.length === 0 && (
            <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">
              Noch keine Unterkapitel vorhanden.
            </p>
          )}

          {subchapters.map((sub, i) => {
            const totalBlocks = blockCounts.find((b) => b.id === sub.$id)?.count ?? 0;
            const completedBlocks = completionCounts.find((c) => c.id === sub.$id)?.count ?? 0;
            const subHasTest = testExistence.find((t) => t.id === sub.$id)?.hasTest ?? false;
            const subTestPassed = testResults.find((t) => t.id === sub.$id)?.passed ?? false;

            const totalItems = totalBlocks + (subHasTest ? 1 : 0);
            const completedItems = completedBlocks + (subTestPassed ? 1 : 0);
            const progress = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
            const isDone = progress === 100 && totalItems > 0;

            return (
              <div
                key={sub.$id}
                className={`glass-card rounded-2xl p-5 flex items-center gap-4 transition-all ${isDone ? "ring-1 ring-green-500/30 !bg-green-50/60 dark:!bg-green-950/20" : ""}`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${isDone ? "bg-green-500/10 text-green-600 dark:text-green-400" : "bg-blue-500/8 text-blue-600 dark:text-blue-400"}`}>
                  {isDone ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </div>
                <Link
                  to={`/topic/${topic.id}/${sub.$id}`}
                  className="flex-1 min-w-0"
                >
                  <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
                    {sub.title}
                  </h3>
                  {/* Fortschrittsanzeige */}
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-black/[0.04] dark:bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${isDone ? "bg-green-500" : "bg-blue-500"}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span className={`text-xs tabular-nums shrink-0 ${isDone ? "text-green-600 dark:text-green-400 font-medium" : "text-gray-400 dark:text-gray-500"}`}>
                      {progress}%
                    </span>
                  </div>
                </Link>

                {isAdmin && (
                  <Form method="post" onSubmit={(e) => {
                    if (!confirm("Unterkapitel und alle Inhalte löschen?")) {
                      e.preventDefault();
                    }
                  }}>
                    <input type="hidden" name="intent" value="deleteSubchapter" />
                    <input type="hidden" name="subchapterId" value={sub.$id} />
                    <button
                      type="submit"
                      className="text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 transition-colors p-1"
                      title="Löschen"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                      </svg>
                    </button>
                  </Form>
                )}
              </div>
            );
          })}
        </div>

        {/* Admin: Add subchapter */}
        {isAdmin && (
          <Form
            ref={formRef}
            method="post"
            className="glass-card rounded-2xl !border-dashed !border-black/[0.08] dark:!border-white/[0.08] p-5"
          >
            <input type="hidden" name="intent" value="addSubchapter" />
            <div className="flex gap-3">
              <input
                name="title"
                type="text"
                placeholder="Neues Unterkapitel..."
                required
                className="glass-input flex-1 px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 text-sm transition-all"
              />
              <button
                type="submit"
                className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all shrink-0"
              >
                + Hinzufügen
              </button>
            </div>
          </Form>
        )}
      </main>
    </div>
  );
}
