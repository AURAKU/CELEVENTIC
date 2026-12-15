import { getSession } from "@/lib/auth";
import { memoryBookMediaList } from "./media-list";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const session = await getSession();
  return memoryBookMediaList(req, session);
}
