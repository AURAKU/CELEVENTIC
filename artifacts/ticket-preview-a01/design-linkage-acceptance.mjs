/**
 * Isolated customized-design → published revision → campaign assignment →
 * issued ticket → guest presentation acceptance (API + optional browser).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "pack", "design-linkage");
fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(path.join(__dirname, "../../package.json"));
const tsxCli = require.resolve("tsx/cli");

const env = {
  ...process.env,
  DATABASE_URL: "file:/tmp/ticket-journey.db",
  CELEVENTIC_APP_ENV: "production",
  NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
  NEXTAUTH_URL: "https://www.celeventic.com",
  CELEVENTIC_PAYMENT_ENV: "sandbox",
};
delete env.RESEND_API_KEY;

const r = spawnSync(
  process.execPath,
  [
    "--import",
    "tsx",
    "--test",
    "--test-concurrency=1",
    "src/services/tickets/__tests__/order-design-binding.test.ts",
  ],
  { cwd: path.join(__dirname, "../.."), env, encoding: "utf8" }
);

const report = {
  generatedAt: new Date().toISOString(),
  suite: "order-design-binding",
  exitCode: r.status,
  passed: r.status === 0,
  stdoutTail: (r.stdout || "").slice(-1200),
  stderrTail: (r.stderr || "").slice(-600),
  lifecycle:
    "Template → Customized Design → Published Revision → Campaign Assignment → Issued Ticket stamp → Guest Presentation (loadStampedOrderDesign)",
  notes: [
    "Issuance stamps designRevisionId/designAssignmentId on ticket.issued logs when an active assignment exists.",
    "Legacy unstamped orders remain without design remapping.",
    "Later publish/assign does not rewrite previously stamped issued tickets.",
    "Cross-organizer revision assignment is rejected.",
    "Preview credentials remain invalid via isTicketDesignPreviewPayload.",
  ],
};

fs.writeFileSync(path.join(OUT, "design-linkage-acceptance.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.passed ? 0 : 1);
