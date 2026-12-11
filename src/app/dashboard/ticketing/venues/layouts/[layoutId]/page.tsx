import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { SeatMapClient } from "./seat-map-client";

export const dynamic = "force-dynamic";

export default async function SeatMapPage({
  params,
}: {
  params: Promise<{ layoutId: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login");
  const { layoutId } = await params;
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">TIX-2</p>
        <h1 className="text-2xl font-bold">Seat map</h1>
        <p className="text-sm text-slate-600">
          Server-authoritative reservations. Canvas-style section grid for large venues (not one DOM
          node per seat at stadium scale).
        </p>
      </div>
      <SeatMapClient layoutId={layoutId} />
    </div>
  );
}
