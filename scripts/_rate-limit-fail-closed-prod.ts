import { rateLimitHighRisk } from "@/lib/rate-limit";

async function main() {
  const result = await rateLimitHighRisk("celewallet:test-fail-closed", 10, 60);
  console.log(JSON.stringify(result));
  if (result.success !== false || result.failClosed !== true || result.backend !== "fail_closed") {
    process.exit(2);
  }
}

main();
