import { AdminTicketTemplatesClient } from "./admin-ticket-templates-client";

/**
 * Admin inventory for the authoritative premium ticket template catalogue.
 * Publication status is code-catalog based — no silent financial or issuance mutation.
 */
export default function AdminTicketTemplatesPage() {
  return <AdminTicketTemplatesClient />;
}
