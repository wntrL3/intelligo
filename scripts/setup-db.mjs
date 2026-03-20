/**
 * Erstellt die Appwrite-Datenbank, Collections und den Storage-Bucket.
 *
 * Ausführen:
 *   node --env-file=.env scripts/setup-db.mjs
 */
import { Client, Databases, Storage, Permission, Role } from "node-appwrite";

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);

const databases = new Databases(client);
const storage = new Storage(client);

const DATABASE_ID = "intelligo";
const SUBCHAPTERS_COLLECTION_ID = "subchapters";
const BLOCKS_COLLECTION_ID = "content_blocks";
const COMPLETIONS_COLLECTION_ID = "completions";
const TESTS_COLLECTION_ID = "tests";
const TEST_RESULTS_COLLECTION_ID = "test_results";
const BUCKET_ID = "media";

async function main() {
  // ── Database ─────────────────────────────────────────────
  try {
    await databases.create(DATABASE_ID, "Intelligo");
    console.log("✓ Datenbank 'intelligo' erstellt");
  } catch (e) {
    if (e.code === 409 || e.message?.includes("maximum")) console.log("• Datenbank 'intelligo' existiert bereits");
    else throw e;
  }

  // ── Subchapters Collection ───────────────────────────────
  try {
    await databases.createCollection(
      DATABASE_ID,
      SUBCHAPTERS_COLLECTION_ID,
      "Subchapters",
      [Permission.read(Role.any())],
    );
    console.log("✓ Collection 'subchapters' erstellt");
  } catch (e) {
    if (e.code === 409) console.log("• Collection 'subchapters' existiert bereits");
    else throw e;
  }

  // Attributes
  const subAttrs = [
    () => databases.createStringAttribute(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, "topicId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, "title", 512, true),
    () => databases.createIntegerAttribute(DATABASE_ID, SUBCHAPTERS_COLLECTION_ID, "order", true),
  ];
  for (const create of subAttrs) {
    try { await create(); } catch (e) { if (e.code !== 409) throw e; }
  }
  console.log("✓ Subchapters-Attribute angelegt");

  // Index für topicId + order
  try {
    await databases.createIndex(
      DATABASE_ID, SUBCHAPTERS_COLLECTION_ID,
      "topicId_order", "key",
      ["topicId", "order"],
    );
  } catch (e) { if (e.code !== 409) throw e; }
  console.log("✓ Subchapters-Index angelegt");

  // ── Content Blocks Collection ────────────────────────────
  try {
    await databases.createCollection(
      DATABASE_ID,
      BLOCKS_COLLECTION_ID,
      "Content Blocks",
      [Permission.read(Role.any())],
    );
    console.log("✓ Collection 'content_blocks' erstellt");
  } catch (e) {
    if (e.code === 409) console.log("• Collection 'content_blocks' existiert bereits");
    else throw e;
  }

  const blockAttrs = [
    () => databases.createStringAttribute(DATABASE_ID, BLOCKS_COLLECTION_ID, "subchapterId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, BLOCKS_COLLECTION_ID, "type", 16, true),
    () => databases.createStringAttribute(DATABASE_ID, BLOCKS_COLLECTION_ID, "content", 1048576, false, ""),
    () => databases.createIntegerAttribute(DATABASE_ID, BLOCKS_COLLECTION_ID, "order", true),
  ];
  for (const create of blockAttrs) {
    try { await create(); } catch (e) { if (e.code !== 409) throw e; }
  }
  console.log("✓ Content-Blocks-Attribute angelegt");

  try {
    await databases.createIndex(
      DATABASE_ID, BLOCKS_COLLECTION_ID,
      "subchapterId_order", "key",
      ["subchapterId", "order"],
    );
  } catch (e) { if (e.code !== 409) throw e; }
  console.log("✓ Content-Blocks-Index angelegt");

  // ── Completions Collection ──────────────────────────────
  try {
    await databases.createCollection(
      DATABASE_ID,
      COMPLETIONS_COLLECTION_ID,
      "Completions",
      [Permission.read(Role.any())],
    );
    console.log("✓ Collection 'completions' erstellt");
  } catch (e) {
    if (e.code === 409 || e.message?.includes("maximum")) console.log("• Collection 'completions' existiert bereits");
    else throw e;
  }

  const compAttrs = [
    () => databases.createStringAttribute(DATABASE_ID, COMPLETIONS_COLLECTION_ID, "userId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, COMPLETIONS_COLLECTION_ID, "blockId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, COMPLETIONS_COLLECTION_ID, "subchapterId", 36, true),
  ];
  for (const create of compAttrs) {
    try { await create(); } catch (e) { if (e.code !== 409) throw e; }
  }
  console.log("✓ Completions-Attribute angelegt");

  try {
    await databases.createIndex(
      DATABASE_ID, COMPLETIONS_COLLECTION_ID,
      "userId_subchapterId", "key",
      ["userId", "subchapterId"],
    );
  } catch (e) { if (e.code !== 409) throw e; }

  try {
    await databases.createIndex(
      DATABASE_ID, COMPLETIONS_COLLECTION_ID,
      "userId_blockId", "unique",
      ["userId", "blockId"],
    );
  } catch (e) { if (e.code !== 409) throw e; }
  console.log("✓ Completions-Indexe angelegt");

  // ── Tests Collection ──────────────────────────────────────
  try {
    await databases.createCollection(
      DATABASE_ID,
      TESTS_COLLECTION_ID,
      "Tests",
      [Permission.read(Role.any())],
    );
    console.log("✓ Collection 'tests' erstellt");
  } catch (e) {
    if (e.code === 409 || e.message?.includes("maximum")) console.log("• Collection 'tests' existiert bereits");
    else throw e;
  }

  const testAttrs = [
    () => databases.createStringAttribute(DATABASE_ID, TESTS_COLLECTION_ID, "subchapterId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, TESTS_COLLECTION_ID, "questionText", 2048, false, ""),
    () => databases.createStringAttribute(DATABASE_ID, TESTS_COLLECTION_ID, "questionImageUrl", 2048, false, ""),
    () => databases.createFloatAttribute(DATABASE_ID, TESTS_COLLECTION_ID, "correctAnswer", true),
  ];
  for (const create of testAttrs) {
    try { await create(); } catch (e) { if (e.code !== 409) throw e; }
  }
  console.log("✓ Tests-Attribute angelegt");

  try {
    await databases.createIndex(
      DATABASE_ID, TESTS_COLLECTION_ID,
      "subchapterId_unique", "unique",
      ["subchapterId"],
    );
  } catch (e) { if (e.code !== 409) throw e; }
  console.log("✓ Tests-Index angelegt");

  // ── Test Results Collection ────────────────────────────────
  try {
    await databases.createCollection(
      DATABASE_ID,
      TEST_RESULTS_COLLECTION_ID,
      "Test Results",
      [Permission.read(Role.any())],
    );
    console.log("✓ Collection 'test_results' erstellt");
  } catch (e) {
    if (e.code === 409 || e.message?.includes("maximum")) console.log("• Collection 'test_results' existiert bereits");
    else throw e;
  }

  const trAttrs = [
    () => databases.createStringAttribute(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, "userId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, "testId", 36, true),
    () => databases.createStringAttribute(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, "subchapterId", 36, true),
    () => databases.createBooleanAttribute(DATABASE_ID, TEST_RESULTS_COLLECTION_ID, "passed", true),
  ];
  for (const create of trAttrs) {
    try { await create(); } catch (e) { if (e.code !== 409) throw e; }
  }
  console.log("✓ Test-Results-Attribute angelegt");

  try {
    await databases.createIndex(
      DATABASE_ID, TEST_RESULTS_COLLECTION_ID,
      "userId_subchapterId", "unique",
      ["userId", "subchapterId"],
    );
  } catch (e) { if (e.code !== 409) throw e; }
  console.log("✓ Test-Results-Index angelegt");

  // ── Storage Bucket ───────────────────────────────────────
  const allowedExtensions = ["jpg", "jpeg", "png", "gif", "webp", "svg"];
  try {
    await storage.createBucket(
      BUCKET_ID,
      "Media",
      [Permission.read(Role.any())],
      false,       // fileSecurity
      true,        // enabled
      30 * 1024 * 1024,  // 30 MB maxFileSize
      allowedExtensions,
    );
    console.log("✓ Storage-Bucket 'media' erstellt");
  } catch (e) {
    if (e.code === 409 || e.message?.includes("maximum")) {
      console.log("• Storage-Bucket 'media' existiert bereits, aktualisiere...");
      await storage.updateBucket(
        BUCKET_ID,
        "Media",
        [Permission.read(Role.any())],
        false,
        true,
        30 * 1024 * 1024,
        allowedExtensions,
      );
      console.log("✓ Storage-Bucket 'media' aktualisiert");
    } else throw e;
  }

  console.log("\n✅ Setup abgeschlossen!");
}

main().catch((e) => {
  console.error("Fehler:", e.message);
  process.exit(1);
});
