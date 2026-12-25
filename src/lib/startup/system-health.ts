import { isAwsS3Ready, resolveAwsS3Config } from "@/lib/uploads/aws-s3";
import { getProviderCredentials, getProviderHealth } from "@/lib/integrations/integration-runtime";
import { getRedisClient } from "@/lib/redis";
import { getVideoWorkerHealth } from "@/lib/video/worker-health";
import { getMediaPipelineHealth } from "@/lib/media/media-health";
import { checkDatabaseHealth, type HealthStatus } from "./db-health";
import {
  getEnvironmentHealthSummary,
  getStorageEnvSummary,
  validateEnvironment,
} from "./env-validation";

export interface ServiceHealth {
  id: string;
  label: string;
  status: HealthStatus;
  message: string;
  /** Optional deep-link for operators (admin UI). */
  href?: string;
  /** Extra lines. Key names / modes only, never secret values. */
  details?: string[];
}

export interface SystemHealthReport {
  checkedAt: string;
  overall: HealthStatus;
  services: ServiceHealth[];
}

function worstStatus(statuses: HealthStatus[]): HealthStatus {
  if (statuses.includes("critical")) return "critical";
  if (statuses.includes("warning")) return "warning";
  return "healthy";
}

export async function getSystemHealthReport(): Promise<SystemHealthReport> {
  const envChecks = validateEnvironment();
  const envSummary = getEnvironmentHealthSummary(envChecks);
  const storageSummary = getStorageEnvSummary();
  const db = await checkDatabaseHealth();
  const videoWorker = await getVideoWorkerHealth();
  const mediaPipeline = await getMediaPipelineHealth();

  const authSecret = envChecks.find((c) => c.key === "NEXTAUTH_SECRET")?.present;
  const authUrl =
    envChecks.find((c) => c.key === "NEXTAUTH_URL")?.present ||
    envChecks.find((c) => c.key === "NEXT_PUBLIC_APP_URL")?.present;
  const authStatus: HealthStatus = !authSecret ? "critical" : !authUrl ? "warning" : "healthy";

  const [emailHealth, paymentHealth, redisHealth, googleHealth, googleCreds, s3Cfg, s3Ready] =
    await Promise.all([
      getProviderHealth("RESEND"),
      getProviderHealth("PAYSTACK"),
      getProviderHealth("REDIS"),
      getProviderHealth("GOOGLE_OAUTH"),
      getProviderCredentials("GOOGLE_OAUTH"),
      resolveAwsS3Config(),
      isAwsS3Ready(),
    ]);

  const emailStatus: HealthStatus =
    emailHealth.state === "healthy" ? "healthy" : emailHealth.state === "disabled" ? "warning" : "warning";
  const paymentStatus: HealthStatus = paymentHealth.state === "healthy" ? "healthy" : "warning";

  const storageStatus: HealthStatus = s3Ready && s3Cfg?.publicBaseUrl ? "healthy" : "warning";

  let redisStatus: HealthStatus = "warning";
  let redisMessage = "Redis optional, not configured";
  if (redisHealth.state === "disabled") {
    redisMessage = "Redis is disabled in Admin → Integrations";
  } else if (redisHealth.state === "missing_credentials") {
    redisMessage = "Redis is enabled but missing a connection URL";
  } else if (redisHealth.state === "healthy") {
    try {
      const client = await getRedisClient();
      if (client) {
        if (client.status === "wait") await client.connect();
        const pong = await client.ping();
        redisStatus = pong === "PONG" ? "healthy" : "warning";
        redisMessage = pong === "PONG" ? "Redis configured and reachable" : "Redis configured but PING failed";
      }
    } catch {
      redisStatus = "warning";
      redisMessage = "Redis credentials resolve, but the server did not respond";
    }
  }

  const pusherPresent = ["PUSHER_APP_ID", "PUSHER_KEY", "PUSHER_SECRET"].every(
    (k) => !!process.env[k]?.trim()
  );
  const pusherStatus: HealthStatus = pusherPresent ? "healthy" : "warning";

  let googleStatus: HealthStatus = "warning";
  let googleMessage = "Google sign-in disabled";
  if (!googleCreds.enabled) {
    googleMessage = "Google OAuth is disabled in Admin → Integrations";
  } else if (googleHealth.state === "missing_credentials") {
    googleMessage = "Google OAuth is enabled but Client ID or secret is missing";
  } else if (googleCreds.publicKey && googleCreds.secret) {
    googleStatus = "healthy";
    googleMessage =
      "Google Client ID and secret resolve from Admin → Integrations. A live callback is still required before treating sign-in as verified.";
  }

  const services: ServiceHealth[] = [
    { id: "database", label: "Database", status: db.status, message: db.message },
    {
      id: "authentication",
      label: "Authentication",
      status: authStatus === "healthy" && db.connected ? "healthy" : authStatus === "healthy" ? "warning" : authStatus,
      message:
        authStatus === "healthy"
          ? "NextAuth secret + app URL configured"
          : !authSecret
            ? "Missing NEXTAUTH_SECRET"
            : "Missing NEXTAUTH_URL / NEXT_PUBLIC_APP_URL",
    },
    {
      id: "email",
      label: "Email",
      status: emailStatus,
      message: emailHealth.message,
      href: "/admin/integrations",
    },
    {
      id: "payments",
      label: "Payments",
      status: paymentStatus,
      message: paymentHealth.message,
      href: "/admin/integrations",
    },
    {
      id: "storage",
      label: "Storage (AWS S3)",
      status: storageStatus,
      message: s3Ready
        ? s3Cfg?.publicBaseUrl
          ? "AWS S3 + CDN configured. Media uploads use cloud storage"
          : "AWS S3 configured. Add CloudFront URL for fastest CDN delivery"
        : "AWS S3 not ready. Uploads fall back to local disk until Admin credentials resolve",
      href: "/admin/integrations",
      details: [
        `Mode: ${s3Ready ? (s3Cfg?.publicBaseUrl ? "aws-s3" : "aws-s3-no-cdn") : storageSummary.mode}`,
        s3Ready ? "Admin/runtime S3 credentials resolved" : "Admin/runtime S3 credentials incomplete or disabled",
        storageSummary.presentKeys.length
          ? `Env keys present: ${storageSummary.presentKeys.join(", ")}`
          : "No AWS S3 env keys set",
        s3Ready
          ? "Uploads route to S3 when credentials resolve"
          : "Uploads fall back to local disk /uploads (Nginx) or /api/uploads",
      ],
    },
    {
      id: "media_pipeline",
      label: "Media Pipeline (FFmpeg)",
      status: mediaPipeline.status,
      message: mediaPipeline.message,
      details: mediaPipeline.details,
    },
    {
      id: "video_worker",
      label: "Video Processing Worker",
      status: videoWorker.status,
      message: videoWorker.message,
      details: [
        videoWorker.workerAlive
          ? `Worker heartbeat: alive (${Math.round((videoWorker.heartbeatAgeMs ?? 0) / 1000)}s ago)`
          : "Worker heartbeat: not detected",
        `Pending video jobs: ${videoWorker.pendingJobs}`,
        `Videos currently PROCESSING: ${videoWorker.stuckProcessingAssets}`,
        videoWorker.lastCompletedAt
          ? `Last completed job: ${videoWorker.lastCompletedAt}`
          : "No video jobs completed yet",
      ],
    },
    {
      id: "redis",
      label: "Redis",
      status: redisStatus,
      message: redisMessage,
      href: "/admin/integrations",
    },
    {
      id: "pusher",
      label: "Pusher",
      status: pusherStatus,
      message: pusherStatus === "healthy" ? "Pusher configured" : "Realtime optional, not configured",
    },
    {
      id: "google_oauth",
      label: "Google OAuth",
      status: googleStatus,
      message: googleMessage,
      href: "/admin/integrations",
    },
    {
      id: "environment",
      label: "Environment",
      status: envSummary.status,
      message: envSummary.message,
      href: "/admin/integrations",
      details: envSummary.details,
    },
  ];

  return {
    checkedAt: new Date().toISOString(),
    overall: worstStatus(services.map((s) => s.status)),
    services,
  };
}
