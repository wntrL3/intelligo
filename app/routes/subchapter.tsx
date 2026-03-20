import { useState, useRef } from "react";
import {
  type LoaderFunctionArgs,
  type ActionFunctionArgs,
  useLoaderData,
  useFetcher,
  Link,
} from "react-router";
import { requireUser } from "~/lib/auth.server";
import { getTopicById } from "~/lib/topics";
import { Header } from "~/components/header";
import {
  getSubchapter,
  getBlocks,
  createBlock,
  updateBlock,
  deleteBlock,
  moveBlock,
  uploadFile,
  getFileUrl,
  getCompletions,
  toggleCompletion,
  resetProgress,
  getTestBySubchapter,
  getTestResult,
} from "~/lib/db.server";
import { LatexText } from "~/components/latex-text";

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { user, isAdmin } = await requireUser(request);
  const topic = getTopicById(params.topicId!);
  if (!topic) throw new Response("Thema nicht gefunden", { status: 404 });

  const subchapter = await getSubchapter(params.subchapterId!);
  let blocks: Awaited<ReturnType<typeof getBlocks>> = [];
  try {
    blocks = await getBlocks(params.subchapterId!);
  } catch {
    // content_blocks Collection existiert noch nicht
  }

  let completedBlockIds: string[] = [];
  try {
    const completions = await getCompletions(user.$id, params.subchapterId!);
    completedBlockIds = Array.from(completions);
  } catch {
    // completions Collection existiert noch nicht
  }

  let hasTest = false;
  let testPassed = false;
  try {
    const test = await getTestBySubchapter(params.subchapterId!);
    hasTest = !!test;
    if (test) testPassed = await getTestResult(user.$id, params.subchapterId!);
  } catch {
    // tests Collection existiert noch nicht
  }

  return { user, isAdmin, topic, subchapter, blocks, completedBlockIds, hasTest, testPassed };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { user, isAdmin } = await requireUser(request);

  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();
  const subchapterId = params.subchapterId!;

  // Fortschritt umschalten — für alle authentifizierten User
  if (intent === "toggleBlock") {
    const blockId = formData.get("blockId")?.toString();
    if (blockId) await toggleCompletion(user.$id, blockId, subchapterId);
    return { ok: true };
  }

  // Fortschritt zurücksetzen — für alle authentifizierten User
  if (intent === "resetProgress") {
    await resetProgress(user.$id, subchapterId);
    return { ok: true };
  }

  // Ab hier nur Admin-Aktionen
  if (!isAdmin) throw new Response("Nicht erlaubt", { status: 403 });

  switch (intent) {
    case "addText": {
      await createBlock(subchapterId, "text", "");
      break;
    }
    case "addVideo": {
      const url = formData.get("url")?.toString();
      if (url) await createBlock(subchapterId, "video", url);
      break;
    }
    case "addImage": {
      const file = formData.get("file") as File | null;
      if (file && file.size > 0) {
        const fileId = await uploadFile(file);
        await createBlock(subchapterId, "image", getFileUrl(fileId));
      }
      break;
    }
    case "updateBlock": {
      const blockId = formData.get("blockId")?.toString();
      const content = formData.get("content")?.toString();
      if (blockId && content !== undefined) await updateBlock(blockId, content ?? "");
      break;
    }
    case "deleteBlock": {
      const blockId = formData.get("blockId")?.toString();
      if (blockId) await deleteBlock(blockId);
      break;
    }
    case "moveUp": {
      const blockId = formData.get("blockId")?.toString();
      if (blockId) await moveBlock(blockId, "up", subchapterId);
      break;
    }
    case "moveDown": {
      const blockId = formData.get("blockId")?.toString();
      if (blockId) await moveBlock(blockId, "down", subchapterId);
      break;
    }
  }

  return { ok: true };
}

// ── Helpers ──────────────────────────────────────────────────

function getYouTubeEmbedUrl(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

// ── Block component (uses its own fetcher) ───────────────────

function BlockItem({
  block,
  index,
  total,
  isAdmin,
  completed,
}: {
  block: any;
  index: number;
  total: number;
  isAdmin: boolean;
  completed: boolean;
}) {
  const fetcher = useFetcher();
  const toggleFetcher = useFetcher();
  const [editing, setEditing] = useState(block.type === "text" && !block.content);

  // Optimistisches Umschalten
  const isToggling = toggleFetcher.formData?.get("intent") === "toggleBlock";
  const shown = isToggling ? !completed : completed;

  return (
    <div className={`group glass-card rounded-2xl overflow-hidden transition-all ${shown ? "ring-1 ring-green-500/30 !bg-green-50/60 dark:!bg-green-950/20" : ""}`}>
      {/* Abhaken */}
      <div className="flex justify-end px-4 pt-3">
        <toggleFetcher.Form method="post">
          <input type="hidden" name="intent" value="toggleBlock" />
          <input type="hidden" name="blockId" value={block.$id} />
          <button
            type="submit"
            className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all ${shown ? "bg-green-500 border-green-500 text-white shadow-sm" : "border-gray-300 dark:border-gray-600 text-gray-300 dark:text-gray-600 hover:border-green-400 hover:text-green-400"}`}
            title={shown ? "Als unerledigt markieren" : "Als erledigt markieren"}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          </button>
        </toggleFetcher.Form>
      </div>
      {/* Admin toolbar */}
      {isAdmin && (
        <div className="flex items-center gap-1 px-4 pt-3 pb-1">
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wide mr-auto">
            {block.type === "text" ? "Text" : block.type === "image" ? "Bild" : "Video"}
          </span>
          {index > 0 && (
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="moveUp" />
              <input type="hidden" name="blockId" value={block.$id} />
              <button className="p-1 text-gray-300 dark:text-gray-600 hover:text-blue-500 transition-colors" title="Nach oben">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
                </svg>
              </button>
            </fetcher.Form>
          )}
          {index < total - 1 && (
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="moveDown" />
              <input type="hidden" name="blockId" value={block.$id} />
              <button className="p-1 text-gray-300 dark:text-gray-600 hover:text-blue-500 transition-colors" title="Nach unten">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
              </button>
            </fetcher.Form>
          )}
          <fetcher.Form method="post">
            <input type="hidden" name="intent" value="deleteBlock" />
            <input type="hidden" name="blockId" value={block.$id} />
            <button className="p-1 text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors" title="Löschen">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </fetcher.Form>
        </div>
      )}

      {/* Block content */}
      <div className="p-4 pt-2">
        {/* TEXT */}
        {block.type === "text" && editing && isAdmin ? (
          <fetcher.Form
            method="post"
            onSubmit={() => setEditing(false)}
          >
            <input type="hidden" name="intent" value="updateBlock" />
            <input type="hidden" name="blockId" value={block.$id} />
            <textarea
              name="content"
              defaultValue={block.content}
              rows={5}
              autoFocus
              className="glass-input w-full px-4 py-3 rounded-xl text-gray-900 dark:text-white text-sm transition-all resize-y"
              placeholder="Text eingeben..."
            />
            <div className="flex gap-2 mt-2">
              <button
                type="submit"
                className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-all"
              >
                Speichern
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xs font-medium px-4 py-2 rounded-lg transition-colors"
              >
                Abbrechen
              </button>
            </div>
          </fetcher.Form>
        ) : block.type === "text" ? (
          <div
            onClick={() => isAdmin && setEditing(true)}
            className={`text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed ${isAdmin ? "cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg p-2 -m-2 transition-colors" : ""} ${!block.content && isAdmin ? "text-gray-400 italic" : ""}`}
          >
            {block.content ? <LatexText content={block.content} /> : (isAdmin ? "Klicke zum Bearbeiten..." : "")}
          </div>
        ) : null}

        {/* IMAGE */}
        {block.type === "image" && (
          <img
            src={block.content}
            alt=""
            className="w-full rounded-xl"
            loading="lazy"
          />
        )}

        {/* VIDEO */}
        {block.type === "video" && (() => {
          const embedUrl = getYouTubeEmbedUrl(block.content);
          return embedUrl ? (
            <div className="relative w-full aspect-video rounded-xl overflow-hidden">
              <iframe
                src={embedUrl}
                className="absolute inset-0 w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            </div>
          ) : (
            <a
              href={block.content}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-500 underline"
            >
              {block.content}
            </a>
          );
        })()}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────

export default function SubchapterPage() {
  const { user, isAdmin, topic, subchapter, blocks, completedBlockIds, hasTest, testPassed } = useLoaderData<typeof loader>();
  const completedSet = new Set(completedBlockIds);
  const fetcher = useFetcher();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showVideoInput, setShowVideoInput] = useState(false);
  const firstName = user.name?.split(" ")[0] || user.email.split("@")[0];

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.set("intent", "addImage");
    fd.set("file", file);
    fetcher.submit(fd, { method: "post", encType: "multipart/form-data" });
    e.target.value = "";
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0a0a0c]">
      <Header firstName={firstName} email={user.email} />

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Back */}
        <Link
          to={`/topic/${topic.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-500 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          {topic.title}
        </Link>

        {/* Subchapter title + Reset */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{subchapter.title}</h1>
          {(completedBlockIds.length > 0 || testPassed) && (
            <fetcher.Form method="post" onSubmit={(e) => {
              if (!confirm("Fortschritt für dieses Unterkapitel zurücksetzen?")) e.preventDefault();
            }}>
              <input type="hidden" name="intent" value="resetProgress" />
              <button
                type="submit"
                className="glass-card inline-flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-red-500 transition-colors px-3 py-1.5 rounded-lg"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
                </svg>
                Zurücksetzen
              </button>
            </fetcher.Form>
          )}
        </div>

        {/* Admin toolbar: add blocks */}
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="addText" />
              <button
                type="submit"
                className="glass-card glass-card-hover inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
                </svg>
                + Text
              </button>
            </fetcher.Form>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="glass-card glass-card-hover inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z" />
              </svg>
              + Bild
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
            />

            <button
              type="button"
              onClick={() => setShowVideoInput((v) => !v)}
              className="glass-card glass-card-hover inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
              </svg>
              + Video
            </button>
          </div>
        )}

        {/* Video URL input */}
        {showVideoInput && (
          <fetcher.Form
            method="post"
            className="flex gap-3 glass-card rounded-2xl p-4"
            onSubmit={() => setShowVideoInput(false)}
          >
            <input type="hidden" name="intent" value="addVideo" />
            <input
              name="url"
              type="url"
              placeholder="YouTube-URL einfügen..."
              required
              autoFocus
              className="glass-input flex-1 px-4 py-2.5 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 text-sm transition-all"
            />
            <button
              type="submit"
              className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-500 hover:to-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all shrink-0"
            >
              Hinzufügen
            </button>
          </fetcher.Form>
        )}

        {/* Content blocks */}
        <div className="space-y-4">
          {blocks.length === 0 && !isAdmin && (
            <p className="text-sm text-gray-400 dark:text-gray-500 py-12 text-center">
              Noch keine Inhalte vorhanden.
            </p>
          )}

          {blocks.length === 0 && isAdmin && (
            <div className="py-12 text-center glass-card rounded-2xl !border-dashed !border-black/[0.08] dark:!border-white/[0.08]">
              <p className="text-sm text-gray-400 dark:text-gray-500">
                Füge Texte, Bilder oder Videos mit den Buttons oben hinzu.
              </p>
            </div>
          )}

          {blocks.map((block, i) => (
            <BlockItem
              key={block.$id}
              block={block}
              index={i}
              total={blocks.length}
              isAdmin={isAdmin}
              completed={completedSet.has(block.$id)}
            />
          ))}

          {/* Test-Link am Ende */}
          {hasTest && (
            <Link
              to={`/topic/${topic.id}/${subchapter.$id}/test`}
              className={`glass-card glass-card-hover flex items-center gap-4 p-5 rounded-2xl transition-all block ${testPassed ? "ring-1 ring-green-500/30 !bg-green-50/60 dark:!bg-green-950/20" : ""}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${testPassed ? "bg-green-500/10 text-green-600 dark:text-green-400" : "bg-blue-500/8 text-blue-600 dark:text-blue-400"}`}>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Test zum Abschluss</h3>
              </div>
              {testPassed ? (
                <span className="inline-flex items-center gap-1 bg-green-500/10 text-green-600 dark:text-green-400 text-xs font-semibold px-3 py-1 rounded-lg">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  Bestanden
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-blue-500/8 text-blue-600 dark:text-blue-400 text-xs font-semibold px-3 py-1 rounded-lg">
                  Test starten
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                  </svg>
                </span>
              )}
            </Link>
          )}

          {/* Admin: Test hinzufügen wenn keiner existiert */}
          {!hasTest && isAdmin && (
            <Link
              to={`/topic/${topic.id}/${subchapter.$id}/test`}
              className="glass-card flex items-center justify-center gap-2 p-5 rounded-2xl !border-dashed !border-black/[0.08] dark:!border-white/[0.08] text-gray-400 hover:text-blue-500 transition-colors block"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span className="text-sm font-medium">Test hinzufügen</span>
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
