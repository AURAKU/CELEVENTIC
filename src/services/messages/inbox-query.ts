/**
 * Database-backed CeleMe inbox paging.
 * Latest-thread selection, search, and counts run in SQL.
 * The previous inbox loaded a 500-message window and rebuilt threads in memory.
 */

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type InboxThreadPage = {
  threadIds: string[];
  lastMessageIds: string[];
  total: number;
};

type LatestRow = {
  id: string;
  threadId: string;
};

function visibilitySql(userId: string, groupThreadIds: string[]): Prisma.Sql {
  if (groupThreadIds.length === 0) {
    return Prisma.sql`(senderId = ${userId} OR recipientId = ${userId})`;
  }
  return Prisma.sql`(senderId = ${userId} OR recipientId = ${userId} OR threadId IN (${Prisma.join(groupThreadIds)}))`;
}

function searchSql(query: string): Prisma.Sql {
  if (!query) return Prisma.empty;
  const like = `%${query}%`;
  return Prisma.sql`AND EXISTS (
    SELECT 1
    FROM user_messages sm
    LEFT JOIN users su ON su.id = sm.senderId
    LEFT JOIN users ru ON ru.id = sm.recipientId
    LEFT JOIN vendor_leads vl ON vl.id = sm.leadId
    LEFT JOIN vendors v ON v.id = vl.vendorId
    WHERE sm.threadId = m.threadId
      AND (
        lower(sm.body) LIKE ${like}
        OR lower(ifnull(sm.subject, '')) LIKE ${like}
        OR lower(su.name) LIKE ${like}
        OR lower(ru.name) LIKE ${like}
        OR lower(ifnull(v.businessName, '')) LIKE ${like}
      )
  )`;
}

export async function queryInboxThreadPage(input: {
  userId: string;
  groupThreadIds: string[];
  page: number;
  limit: number;
  searchQuery?: string;
}): Promise<InboxThreadPage> {
  const take = Math.min(100, Math.max(1, input.limit));
  const page = Math.max(1, input.page);
  const skip = (page - 1) * take;
  const q = input.searchQuery?.trim().toLowerCase() ?? "";
  const visible = visibilitySql(input.userId, input.groupThreadIds);
  const search = searchSql(q);

  const countRows = await prisma.$queryRaw<Array<{ total: number | bigint }>>`
    SELECT COUNT(*) AS total
    FROM (
      SELECT m.threadId AS threadId
      FROM user_messages m
      INNER JOIN (
        SELECT threadId, MAX(createdAt) AS lastAt
        FROM user_messages
        WHERE ${visible}
        GROUP BY threadId
      ) latest ON latest.threadId = m.threadId AND latest.lastAt = m.createdAt
      INNER JOIN (
        SELECT threadId, createdAt, MAX(id) AS lastId
        FROM user_messages
        WHERE ${visible}
        GROUP BY threadId, createdAt
      ) pick ON pick.lastId = m.id
      WHERE 1 = 1
      ${search}
    ) counted
  `;

  const rows = await prisma.$queryRaw<LatestRow[]>`
    SELECT m.id AS id, m.threadId AS threadId
    FROM user_messages m
    INNER JOIN (
      SELECT threadId, MAX(createdAt) AS lastAt
      FROM user_messages
      WHERE ${visible}
      GROUP BY threadId
    ) latest ON latest.threadId = m.threadId AND latest.lastAt = m.createdAt
    INNER JOIN (
      SELECT threadId, createdAt, MAX(id) AS lastId
      FROM user_messages
      WHERE ${visible}
      GROUP BY threadId, createdAt
    ) pick ON pick.lastId = m.id
    WHERE 1 = 1
    ${search}
    ORDER BY m.createdAt DESC, m.threadId DESC
    LIMIT ${take} OFFSET ${skip}
  `;

  const totalRaw = countRows[0]?.total ?? 0;
  const total = typeof totalRaw === "bigint" ? Number(totalRaw) : Number(totalRaw);

  return {
    threadIds: rows.map((row) => row.threadId),
    lastMessageIds: rows.map((row) => row.id),
    total: Number.isFinite(total) ? total : 0,
  };
}
