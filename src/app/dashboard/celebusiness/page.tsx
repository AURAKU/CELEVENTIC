import { redirect } from "next/navigation";

/** Historical CeleBusiness URL. Business Workspace now lives in CeleMarket. */
export default function CeleBusinessAliasPage() {
  redirect("/dashboard/celemarket");
}
