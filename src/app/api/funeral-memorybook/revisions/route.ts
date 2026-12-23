import { getSession } from "@/lib/auth";
import { memoryBookRevisionList, memoryBookRevisionRestore } from "./revision-handlers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const session = await getSession();
  return memoryBookRevisionList(req, session);
}

export async function POST(req: Request) {
  const session = await getSession();
  return memoryBookRevisionRestore(req, session);
}
