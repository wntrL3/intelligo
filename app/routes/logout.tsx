import { type ActionFunctionArgs, redirect } from "react-router";
import { createSessionClient } from "~/lib/appwrite.server";
import { getSessionFromRequest, clearSessionCookieHeader } from "~/lib/session.server";

export async function action({ request }: ActionFunctionArgs) {
  const session = getSessionFromRequest(request);

  if (session) {
    try {
      const { account } = createSessionClient(session);
      await account.deleteSession("current");
    } catch {
      // Session ist möglicherweise schon abgelaufen
    }
  }

  return redirect("/login", {
    headers: { "Set-Cookie": clearSessionCookieHeader() },
  });
}
