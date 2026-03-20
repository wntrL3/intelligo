import { createAdminClient } from "./appwrite.server";
import { Query, ID } from "node-appwrite";

const DATABASE_ID = "intelligo";
const SUBCHAPTERS_COLLECTION_ID = "subchapters";
const BLOCKS_COLLECTION_ID = "content_blocks";
const COMPLETIONS_COLLECTION_ID = "completions";
const TESTS_COLLECTION_ID = "tests";
const TEST_RESULTS_COLLECTION_ID = "test_results";
const BUCKET_ID = "media";

// ── Subchapters ──────────────────────────────────────────────

export async function getSubchapters(topicId: string) {
  const { databases } = createAdminClient();
  const result = await databases.listDocuments(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, [
    Query.equal("topicId", topicId),
    Query.orderAsc("order"),
  ]);
  return result.documents;
}

export async function getSubchapter(id: string) {
  const { databases } = createAdminClient();
  return databases.getDocument(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, id);
}

export async function createSubchapter(topicId: string, title: string) {
  const { databases } = createAdminClient();
  const existing = await databases.listDocuments(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, [
    Query.equal("topicId", topicId),
    Query.orderDesc("order"),
    Query.limit(1),
  ]);
  const maxOrder = existing.documents.length > 0 ? (existing.documents[0].order as number) : 0;

  return databases.createDocument(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, ID.unique(), {
    topicId,
    title,
    order: maxOrder + 1,
  });
}

export async function deleteSubchapter(id: string) {
  const { databases } = createAdminClient();
  // Zuerst alle Blöcke löschen (falls Collection existiert)
  try {
    const blocks = await databases.listDocuments(DATABASE_ID, BLOCKS_COLLECTION_ID, [
      Query.equal("subchapterId", id),
    ]);
    for (const block of blocks.documents) {
      await databases.deleteDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, block.$id);
    }
  } catch {
    // content_blocks Collection existiert noch nicht
  }
  // Test + Ergebnisse löschen
  try {
    const tests = await databases.listDocuments(DATABASE_ID, TESTS_COLLECTION_ID, [
      Query.equal("subchapterId", id), Query.limit(1),
    ]);
    if (tests.documents.length > 0) {
      const results = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
        Query.equal("subchapterId", id),
      ]);
      for (const r of results.documents) {
        await databases.deleteDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, r.$id);
      }
      await databases.deleteDocument(DATABASE_ID, TESTS_COLLECTION_ID, tests.documents[0].$id);
    }
  } catch {
    // tests/test_results Collection existiert noch nicht
  }
  // Completions löschen
  try {
    const completions = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
      Query.equal("subchapterId", id),
    ]);
    for (const c of completions.documents) {
      await databases.deleteDocument(DATABASE_ID, COMPLETIONS_COLLECTION_ID, c.$id);
    }
  } catch {
    // completions Collection existiert noch nicht
  }
  return databases.deleteDocument(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, id);
}

// ── Content Blocks ───────────────────────────────────────────

export async function getBlocks(subchapterId: string) {
  const { databases } = createAdminClient();
  const result = await databases.listDocuments(DATABASE_ID, BLOCKS_COLLECTION_ID, [
    Query.equal("subchapterId", subchapterId),
    Query.orderAsc("order"),
  ]);
  return result.documents;
}

export async function createBlock(subchapterId: string, type: string, content: string) {
  const { databases } = createAdminClient();
  const existing = await databases.listDocuments(DATABASE_ID, BLOCKS_COLLECTION_ID, [
    Query.equal("subchapterId", subchapterId),
    Query.orderDesc("order"),
    Query.limit(1),
  ]);
  const maxOrder = existing.documents.length > 0 ? (existing.documents[0].order as number) : 0;

  return databases.createDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, ID.unique(), {
    subchapterId,
    type,
    content,
    order: maxOrder + 1,
  });
}

export async function updateBlock(id: string, content: string) {
  const { databases } = createAdminClient();
  return databases.updateDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, id, { content });
}

export async function deleteBlock(id: string) {
  const { databases } = createAdminClient();
  return databases.deleteDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, id);
}

export async function moveBlock(id: string, direction: "up" | "down", subchapterId: string) {
  const { databases } = createAdminClient();
  const blocks = await getBlocks(subchapterId);
  const index = blocks.findIndex((b) => b.$id === id);
  if (index === -1) return;

  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= blocks.length) return;

  const currentOrder = blocks[index].order as number;
  const swapOrder = blocks[swapIndex].order as number;

  await databases.updateDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, blocks[index].$id, {
    order: swapOrder,
  });
  await databases.updateDocument(DATABASE_ID, BLOCKS_COLLECTION_ID, blocks[swapIndex].$id, {
    order: currentOrder,
  });
}

// ── File Upload ──────────────────────────────────────────────

export async function uploadFile(file: File) {
  const { storage } = createAdminClient();
  const { InputFile } = await import("node-appwrite/file");
  const buffer = Buffer.from(await file.arrayBuffer());
  const inputFile = InputFile.fromBuffer(buffer, file.name);
  const result = await storage.createFile({ bucketId: BUCKET_ID, fileId: ID.unique(), file: inputFile });
  return result.$id;
}

export function getFileUrl(fileId: string) {
  return `${process.env.APPWRITE_ENDPOINT}/storage/buckets/${BUCKET_ID}/files/${fileId}/view?project=${process.env.APPWRITE_PROJECT_ID}`;
}

// ── Completions (Fortschritt) ───────────────────────────────

export async function getCompletions(userId: string, subchapterId: string): Promise<Set<string>> {
  const { databases } = createAdminClient();
  const result = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("subchapterId", subchapterId),
    Query.limit(100),
  ]);
  return new Set(result.documents.map((d) => d.blockId as string));
}

export async function resetProgress(userId: string, subchapterId: string) {
  const { databases } = createAdminClient();
  // Completions löschen
  const completions = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("subchapterId", subchapterId),
    Query.limit(100),
  ]);
  for (const c of completions.documents) {
    await databases.deleteDocument(DATABASE_ID, COMPLETIONS_COLLECTION_ID, c.$id);
  }
  // Test-Ergebnis löschen
  const results = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("subchapterId", subchapterId),
    Query.limit(1),
  ]);
  for (const r of results.documents) {
    await databases.deleteDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, r.$id);
  }
}

export async function toggleCompletion(userId: string, blockId: string, subchapterId: string) {
  const { databases } = createAdminClient();
  const existing = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("blockId", blockId),
    Query.limit(1),
  ]);

  if (existing.documents.length > 0) {
    await databases.deleteDocument(DATABASE_ID, COMPLETIONS_COLLECTION_ID, existing.documents[0].$id);
    return { completed: false };
  }

  await databases.createDocument(DATABASE_ID, COMPLETIONS_COLLECTION_ID, ID.unique(), {
    userId,
    blockId,
    subchapterId,
  });
  return { completed: true };
}

export async function getCompletionCounts(userId: string, subchapterIds: string[]) {
  const { databases } = createAdminClient();
  const counts = await Promise.all(
    subchapterIds.map(async (id) => {
      const result = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
        Query.equal("userId", userId),
        Query.equal("subchapterId", id),
        Query.limit(1),
        Query.select(["$id"]),
      ]);
      return { id, count: result.total };
    })
  );
  return counts;
}

// ── Tests ───────────────────────────────────────────────────

export async function getTestBySubchapter(subchapterId: string) {
  const { databases } = createAdminClient();
  const result = await databases.listDocuments(DATABASE_ID, TESTS_COLLECTION_ID, [
    Query.equal("subchapterId", subchapterId),
    Query.limit(1),
  ]);
  return result.documents[0] ?? null;
}

export async function createTest(subchapterId: string, questionText: string, questionImageUrl: string, correctAnswer: number) {
  const { databases } = createAdminClient();
  return databases.createDocument(DATABASE_ID, TESTS_COLLECTION_ID, ID.unique(), {
    subchapterId,
    questionText,
    questionImageUrl,
    correctAnswer,
  });
}

export async function updateTest(testId: string, data: { questionText?: string; questionImageUrl?: string; correctAnswer?: number }) {
  const { databases } = createAdminClient();
  return databases.updateDocument(DATABASE_ID, TESTS_COLLECTION_ID, testId, data);
}

export async function deleteTest(testId: string) {
  const { databases } = createAdminClient();
  // Ergebnisse löschen
  const results = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
    Query.equal("testId", testId),
  ]);
  for (const r of results.documents) {
    await databases.deleteDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, r.$id);
  }
  return databases.deleteDocument(DATABASE_ID, TESTS_COLLECTION_ID, testId);
}

// ── Test Results ────────────────────────────────────────────

export async function getTestResult(userId: string, subchapterId: string): Promise<boolean> {
  const { databases } = createAdminClient();
  const result = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("subchapterId", subchapterId),
    Query.limit(1),
  ]);
  return result.documents.length > 0 && (result.documents[0].passed as boolean);
}

export async function saveTestResult(userId: string, testId: string, subchapterId: string, passed: boolean) {
  const { databases } = createAdminClient();
  const existing = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
    Query.equal("userId", userId),
    Query.equal("subchapterId", subchapterId),
    Query.limit(1),
  ]);

  if (existing.documents.length > 0) {
    return databases.updateDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, existing.documents[0].$id, { passed });
  }
  return databases.createDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, ID.unique(), {
    userId, testId, subchapterId, passed,
  });
}

export async function getTestResultsForSubchapters(userId: string, subchapterIds: string[]) {
  const { databases } = createAdminClient();
  return Promise.all(
    subchapterIds.map(async (id) => {
      const result = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
        Query.equal("userId", userId),
        Query.equal("subchapterId", id),
        Query.limit(1),
      ]);
      const passed = result.documents.length > 0 && (result.documents[0].passed as boolean);
      return { id, passed };
    })
  );
}

// ── Global User Data ─────────────────────────────────────────

export async function resetAllUserProgress(userId: string) {
  const { databases } = createAdminClient();

  // Alle Completions löschen
  let hasMore = true;
  while (hasMore) {
    const result = await databases.listDocuments(DATABASE_ID, COMPLETIONS_COLLECTION_ID, [
      Query.equal("userId", userId),
      Query.limit(100),
    ]);
    for (const doc of result.documents) {
      await databases.deleteDocument(DATABASE_ID, COMPLETIONS_COLLECTION_ID, doc.$id);
    }
    hasMore = result.documents.length > 0;
  }

  // Alle Test-Ergebnisse löschen
  hasMore = true;
  while (hasMore) {
    const result = await databases.listDocuments(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, [
      Query.equal("userId", userId),
      Query.limit(100),
    ]);
    for (const doc of result.documents) {
      await databases.deleteDocument(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, doc.$id);
    }
    hasMore = result.documents.length > 0;
  }
}

export async function deleteUserAccount(userId: string) {
  const { users } = createAdminClient();
  // Erst Fortschritt löschen
  await resetAllUserProgress(userId);
  // Dann Appwrite-Account löschen
  await users.delete(userId);
}

export async function getTestExistence(subchapterIds: string[]) {
  const { databases } = createAdminClient();
  return Promise.all(
    subchapterIds.map(async (id) => {
      const result = await databases.listDocuments(DATABASE_ID, TESTS_COLLECTION_ID, [
        Query.equal("subchapterId", id),
        Query.limit(1),
        Query.select(["$id"]),
      ]);
      return { id, hasTest: result.total > 0 };
    })
  );
}
