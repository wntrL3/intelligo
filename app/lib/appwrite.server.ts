import { Client, Account, Databases, Storage, Users } from "node-appwrite";

/** Admin client – für serverseitige Operationen mit API-Key */
export function createAdminClient() {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT!)
    .setProject(process.env.APPWRITE_PROJECT_ID!)
    .setKey(process.env.APPWRITE_API_KEY!);

  return {
    account: new Account(client),
    databases: new Databases(client),
    storage: new Storage(client),
    users: new Users(client),
  };
}

/** Session client – für authentifizierte User-Anfragen */
export function createSessionClient(session: string) {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT!)
    .setProject(process.env.APPWRITE_PROJECT_ID!)
    .setSession(session);

  return {
    account: new Account(client),
    databases: new Databases(client),
    storage: new Storage(client),
  };
}
