import { rateLimit } from "@/lib/rate-limit";

async function main() {
  const result = await rateLimit("celewallet:test-memory-fallback", 10, 60, { riskTier: "standard" });
  console.log(JSON.stringify(result));
  if (result.success !== true || result.backend !== "memory") process.exit(2);
}

main();
