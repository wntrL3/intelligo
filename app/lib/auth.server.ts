import { redirect } from "react-router";
import { createSessionClient } from "./appwrite.server";
import { getSessionFromRequest } from "./session.server";

export async function requireUser(request: Request) {
  const session = getSessionFromRequest(request);
  if (!session) throw redirect("/login");

  try {
    const { account } = createSessionClient(session);
    const user = await account.get();
    return { user, isAdmin: user.labels?.includes("admin") ?? false };
  } catch {
    throw redirect("/login");
  }
}
