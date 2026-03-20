import { type LoaderFunctionArgs, redirect, Link } from "react-router";
import { useLoaderData } from "react-router";
import { createSessionClient } from "~/lib/appwrite.server";
import { getSessionFromRequest } from "~/lib/session.server";
import { topics } from "~/lib/topics";
import { getSubchapters, getBlocks, getCompletionCounts, getTestExistence, getTestResultsForSubchapters } from "~/lib/db.server";
import { Header } from "~/components/header";

export async function loader({ request }: LoaderFunctionArgs) {
  const session = getSessionFromRequest(request);
  if (!session) return redirect("/login");

  try {
    const { account } = createSessionClient(session);
    const user = await account.get();

    // Pro Thema: Unterkapitel, Blöcke, Completions, Tests laden
    const topicStats = await Promise.all(
      topics.map(async (t) => {
        const subs = await getSubchapters(t.id);
        const subIds = subs.map((s) => s.$id);

        if (subIds.length === 0) {
          return { topicId: t.id, subCount: 0, totalItems: 0, completedItems: 0 };
        }

        const [blockCounts, completionCounts, testExistence, testResults] = await Promise.all([
          Promise.all(subs.map(async (s) => {
            try { return { id: s.$id, count: (await getBlocks(s.$id)).length }; }
            catch { return { id: s.$id, count: 0 }; }
          })),
          getCompletionCounts(user.$id, subIds).catch(() => [] as { id: string; count: number }[]),
          getTestExistence(subIds).catch(() => [] as { id: string; hasTest: boolean }[]),
          getTestResultsForSubchapters(user.$id, subIds).catch(() => [] as { id: string; passed: boolean }[]),
        ]);

        let totalItems = 0;
        let completedItems = 0;
        for (const sub of subs) {
          const blocks = blockCounts.find((b) => b.id === sub.$id)?.count ?? 0;
          const completed = completionCounts.find((c) => c.id === sub.$id)?.count ?? 0;
          const hasTest = testExistence.find((t) => t.id === sub.$id)?.hasTest ?? false;
          const testPassed = testResults.find((t) => t.id === sub.$id)?.passed ?? false;
          totalItems += blocks + (hasTest ? 1 : 0);
          completedItems += completed + (testPassed ? 1 : 0);
        }

        return { topicId: t.id, subCount: subs.length, totalItems, completedItems };
      })
    );

    return { user, topicStats };
  } catch {
    return redirect("/login");
  }
}

export default function Home() {
  const { user, topicStats } = useLoaderData<typeof loader>();

  const firstName = user.name?.split(" ")[0] || user.email.split("@")[0];

  // Gesamtfortschritt über alle Kapitel
  const totalAll = topicStats.reduce((sum, t) => sum + t.totalItems, 0);
  const completedAll = topicStats.reduce((sum, t) => sum + t.completedItems, 0);
  const overallProgress = totalAll > 0 ? Math.round((completedAll / totalAll) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c]">
      <Header firstName={firstName} email={user.email} />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        {/* Welcome banner */}
        <div className="glass-card rounded-3xl p-6 overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.06] to-indigo-500/[0.04] dark:from-blue-500/[0.08] dark:to-indigo-500/[0.04] pointer-events-none" />
          <div className="relative">
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-1">Willkommen zurück,</p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight mb-4">{firstName}</h1>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Gesamtfortschritt</span>
                <span className="font-semibold text-gray-900 dark:text-white tabular-nums">{overallProgress}%</span>
              </div>
              <div className="h-2 bg-black/[0.04] dark:bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-500"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Topics */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 tracking-tight">Mathe-Kurs</h2>
          <div className="space-y-3">
            {topics.map((topic) => {
              const stats = topicStats.find((s) => s.topicId === topic.id);
              const subCount = stats?.subCount ?? 0;
              const progress = stats && stats.totalItems > 0
                ? Math.round((stats.completedItems / stats.totalItems) * 100)
                : 0;
              const isDone = progress === 100 && (stats?.totalItems ?? 0) > 0;

              const radius = 18;
              const circumference = 2 * Math.PI * radius;
              const strokeColor = isDone ? "rgb(34 197 94)" : "rgb(59 130 246)";
              const trackColor = isDone ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.08)";

              return (
                <Link
                  key={topic.id}
                  to={`/topic/${topic.id}`}
                  className="glass-card glass-card-hover rounded-2xl p-5 flex items-center gap-4 cursor-pointer transition-all block"
                >
                  <div className="text-3xl w-12 h-12 flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.06] rounded-xl shrink-0">
                    {topic.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                      {topic.title}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{topic.description}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {subCount} {subCount === 1 ? "Unterkapitel" : "Unterkapitel"}
                    </p>
                  </div>
                  {/* Fortschrittskreis */}
                  <div className="relative w-11 h-11 shrink-0">
                    <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
                      <circle cx="22" cy="22" r={radius} fill="none" stroke={trackColor} strokeWidth="3" />
                      <circle cx="22" cy="22" r={radius} fill="none" stroke={strokeColor} strokeWidth="3" strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - progress / 100)}
                        className="transition-all duration-300"
                      />
                    </svg>
                    <span className={`absolute inset-0 flex items-center justify-center text-[10px] font-semibold tabular-nums ${isDone ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>
                      {progress}%
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
