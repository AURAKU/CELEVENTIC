/**
 * Isolated PostgreSQL 16 client for ticket concurrency acceptance.
 * Uses `.prisma/tickets-pg`, not the product SQLite Prisma client.
 */

import { PrismaClient, Prisma } from ".prisma/tickets-pg";
import { assertDisposableTicketPgUrl, requireTicketTestDatabaseUrl } from "@/lib/tickets/disposable-pg-url";

export type TicketPgClient = PrismaClient;
export type TicketPgTx = Prisma.TransactionClient;

const globalForTicketPg = globalThis as unknown as {
  __ticketPgClients?: Map<string, PrismaClient>;
};

function clientRegistry(): Map<string, PrismaClient> {
  if (!globalForTicketPg.__ticketPgClients) {
    globalForTicketPg.__ticketPgClients = new Map();
  }
  return globalForTicketPg.__ticketPgClients;
}

export function getTicketPgClient(overrideUrl?: string): PrismaClient {
  const url = overrideUrl?.trim() || requireTicketTestDatabaseUrl();
  assertDisposableTicketPgUrl(url);
  const registry = clientRegistry();
  let client = registry.get(url);
  if (!client) {
    client = new PrismaClient({ datasources: { db: { url } } });
    registry.set(url, client);
  }
  return client;
}

export async function disconnectAllTicketPgClients(): Promise<void> {
  const registry = clientRegistry();
  await Promise.all([...registry.values()].map((client) => client.$disconnect().catch(() => undefined)));
  registry.clear();
}

export async function withTicketPgTx<T>(
  fn: (tx: TicketPgTx) => Promise<T>,
  client: PrismaClient = getTicketPgClient()
): Promise<T> {
  return client.$transaction(fn, {
    maxWait: 10_000,
    timeout: 10_000,
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  });
}
