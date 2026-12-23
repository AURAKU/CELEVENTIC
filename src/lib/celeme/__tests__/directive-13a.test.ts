import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { inviteCall, signalCall } from "@/services/messages/call.service";
import { shouldDeliverCeleMeCustomerRealtimeEvent } from "@/lib/celeme/call-capability";

describe("CeleMe Directive 13A source gates", () => {
  it("preserves calling implementation files", () => {
    for (const rel of [
      "src/components/messages/celeme-call-panel.tsx",
      "src/services/messages/call.service.ts",
      "src/lib/celeme/call-capability.ts",
      "src/lib/celeme/turn-credentials.ts",
      "src/app/api/messages/calls/route.ts",
    ]) {
      assert.equal(readFileSync(path.join(process.cwd(), rel), "utf8").length > 40, true, rel);
    }
  });

  it("rejects deferred calling without issuing TURN credentials", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/calls/route.ts"), "utf8");
    assert.match(src, /status: 501/);
    assert.match(src, /iceServers: \[\]/);
    assert.match(src, /DEFERRED/);
    assert.match(src, /if \(!capability.available\) return deferredResponse\(capability\);/);
    const deferredStart = src.indexOf("function deferredResponse");
    const deferredBody = src.slice(deferredStart, src.indexOf("export async function GET"));
    assert.equal(deferredBody.includes("turnConfigured"), false);
    assert.equal(deferredBody.includes("sfuConfigured"), false);
    assert.equal(src.includes("connected: true"), false);
  });

  it("fails closed on every preserved call-service operation while calling is deferred", () => {
    const src = readFileSync(path.join(process.cwd(), "src/services/messages/call.service.ts"), "utf8");
    assert.match(src, /requireCeleMeCallingCustomerAvailable/);
    for (const fn of [
      "inviteCall",
      "acceptCall",
      "rejectCall",
      "hangupCall",
      "signalCall",
      "listPendingIncomingCalls",
      "listMissedCallEvents",
      "listCallHistory",
    ]) {
      const start = src.indexOf(`export async function ${fn}`);
      assert.ok(start >= 0, fn);
      const next = src.indexOf("export async function ", start + 1);
      const body = src.slice(start, next === -1 ? undefined : next);
      assert.match(body, /requireCeleMeCallingCustomerAvailable/);
    }
  });

  it("rejects call creation and signaling before any session is opened", async () => {
    const previousEnabled = process.env.CELEME_CALLS_ENABLED;
    const previousFounder = process.env.CELEME_CALLS_FOUNDER_ACTIVATION;
    process.env.CELEME_CALLS_ENABLED = "false";
    delete process.env.CELEME_CALLS_FOUNDER_ACTIVATION;
    try {
      await assert.rejects(
        () =>
          inviteCall({
            callerUserId: "user-a",
            threadId: "thread-a",
            calleeUserId: "user-b",
            media: "audio",
          }),
        /CeleMe calling is not available/
      );
      await assert.rejects(
        () =>
          signalCall({
            userId: "user-a",
            callId: "call-a",
            kind: "offer",
            payload: {},
          }),
        /CeleMe calling is not available/
      );
    } finally {
      if (previousEnabled === undefined) delete process.env.CELEME_CALLS_ENABLED;
      else process.env.CELEME_CALLS_ENABLED = previousEnabled;
      if (previousFounder === undefined) delete process.env.CELEME_CALLS_FOUNDER_ACTIVATION;
      else process.env.CELEME_CALLS_FOUNDER_ACTIVATION = previousFounder;
    }
  });

  it("enforces voice uploads on the existing private media route", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/v2/media/upload/route.ts"), "utf8");
    assert.match(src, /validateCeleMeVoiceUpload/);
    assert.match(src, /inspectCeleMeVoiceAudio/);
    assert.match(src, /isAllowedCeleMeVoiceCodec/);
    assert.match(src, /!isAllowedCeleMeVoiceCodec/);
    assert.equal(src.includes("inspection?.codec &&"), false);
    assert.match(src, /retentionUntil/);
    assert.match(src, /durationSeconds/);
    assert.match(src, /purpose/);
    assert.match(src, /celeme:media-upload:/);
  });

  it("keeps hold-to-record from immediately stopping a tap start", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/messages/celeme-voice-recorder.tsx"), "utf8");
    assert.match(src, /startedThisGestureRef/);
    assert.match(src, /suppressClickRef/);
    assert.match(src, /getUserMedia\(\{ audio: true, video: false \}\)/);
    assert.match(src, /Slide left to cancel|messages_voice_slide_cancel/);
    assert.match(src, /startX - event.clientX >= 72/);
    assert.match(src, /startRecordingClock/);
    assert.match(src, /handle.analyser.getByteFrequencyData/);
    assert.match(src, /audioBitsPerSecond: 32_000/);
    assert.match(src, /allowedMimeTypes/);
    assert.match(src, /pickMimeType\(allowedMimeTypes\)/);
    assert.match(src, /voiceFileExtension/);
    assert.match(src, /NotAllowedError/);
    assert.match(src, /stream\?\.getTracks\(\)\.forEach/);
  });

  it("reuses an existing attachment message instead of creating a duplicate", () => {
    const src = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    assert.match(src, /attachmentId: input.attachmentId/);
    assert.match(src, /if \(existing\) return existing/);
  });

  it("keeps customer Guide copy free of calling advertising", () => {
    const catalog = readFileSync(path.join(process.cwd(), "src/lib/celeventic-guide/catalog-completeness.ts"), "utf8");
    const journey = readFileSync(path.join(process.cwd(), "src/lib/celeventic-guide/platform-journey.ts"), "utf8");
    const coverage = readFileSync(path.join(process.cwd(), "src/lib/celeventic-guide/coverage-matrix.ts"), "utf8");
    assert.equal(catalog.includes("Calling is not available"), false);
    assert.equal(catalog.includes('"call"'), false);
    assert.equal(journey.includes("Audio and video calling is not available"), false);
    assert.equal(coverage.includes("Calling stays unavailable."), false);
  });

  it("localizes voice-message inbox actions", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    assert.match(src, /ecosystem.messages_reply_action/);
    assert.match(src, /ecosystem.messages_voice_body/);
    assert.match(src, /ecosystem.messages_open_attachment/);
    assert.equal(src.includes(">Reply<"), false);
    assert.equal(src.includes("Open secure attachment"), false);
    assert.match(src, /MESSAGE_STAR_EMOJI/);
    assert.match(src, /ecosystem.messages_star/);
    assert.match(src, /ecosystem.messages_upload_cancelled/);
    assert.match(src, /ecosystem.messages_send_failed/);
    const player = readFileSync(
      path.join(process.cwd(), "src/components/messages/voice-attachment-player.tsx"),
      "utf8"
    );
    assert.match(player, /ecosystem.messages_voice_speed/);
    assert.match(src, /ecosystem.messages_compose_title/);
    assert.match(src, /ecosystem.messages_gallery_empty/);
    assert.equal(src.includes("Create CeleMe group"), false);
    assert.equal(src.includes("No media in this conversation yet."), false);
    assert.equal(src.includes("Your contacts"), false);
    assert.match(src, /localizeVoiceMessageBody/);
    assert.match(src, /localizeSendError/);
    assert.match(src, /visualViewport/);
    assert.match(src, /celeme.call./);
    assert.match(src, /messageDateLocale/);
    assert.match(src, /measureClientAudioDuration/);
    assert.match(src, /border-teal-100 bg-teal-50\/70/);
    assert.match(src, /messages_send_rate_limited/);
    assert.match(src, /messages_forward_rate_limited/);
    assert.match(src, /messages_edit_expired/);
    assert.equal(src.includes('d.error || t("ecosystem.messages_forward_failed")'), false);
    assert.equal(src.includes("data.reason ??"), false);
    assert.match(src, /localizeReturnError/);
    assert.match(src, /return t\(fallbackKey\)/);
    assert.match(src, /messages_react_failed/);
    assert.match(player, /waveformNonce/);
    assert.match(src, /ecosystem.messages_report_details/);
    assert.equal(src.includes("Reported from CeleMe conversation"), false);
    const notificationCopy = readFileSync(
      path.join(process.cwd(), "src/lib/celeme/notification-copy.ts"),
      "utf8"
    );
    assert.match(notificationCopy, /ecosystem.messages_notify_from/);
    assert.match(notificationCopy, /ecosystem.messages_voice_body/);
    assert.match(notificationCopy, /messages_attachment_body/);
    assert.match(notificationCopy, /isDeferredCallingNotification/);
    assert.match(notificationCopy, /deferredCallingNotificationWhere/);
    const notificationServiceSrc = readFileSync(
      path.join(process.cwd(), "src/services/notifications/notification.service.ts"),
      "utf8"
    );
    assert.match(notificationServiceSrc, /customerNotificationWhere/);
    assert.match(notificationServiceSrc, /where: \{ id, \.\.\.customerNotificationWhere\(userId\) \}/);
    assert.match(notificationServiceSrc, /where: customerNotificationWhere\(userId\)/);
    const notificationsRoute = readFileSync(
      path.join(process.cwd(), "src/app/api/notifications/route.ts"),
      "utf8"
    );
    assert.match(notificationsRoute, /result\.count === 0/);
    assert.match(notificationsRoute, /Notification not found/);
    assert.match(notificationServiceSrc, /isDeferredCallingNotification/);
    assert.match(notificationServiceSrc, /getCeleMeCallCapability/);
    for (const rel of [
      "src/app/dashboard/notifications/page.tsx",
      "src/components/notifications/notification-bell.tsx",
      "src/components/ecosystem/home-notifications.tsx",
    ]) {
      const surface = readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.match(surface, /localizeCeleMeNotificationTitle/);
      assert.match(surface, /localizeCeleMeNotificationMessage/);
      assert.match(surface, /isDeferredCallingNotification\(item\.title, item\.message, item\.type\)/);
    }
    const search = readFileSync(path.join(process.cwd(), "src/components/layout/global-search.tsx"), "utf8");
    assert.match(search, /localizeSearchHitName/);
    assert.match(search, /ecosystem.messages_voice_body/);
    assert.match(search, /dashboard.search_group_messages/);
    assert.match(search, /dashboard.search_result_one/);
    assert.equal(search.includes('events: "Events"'), false);
    assert.equal(search.includes('"result"'), false);
    assert.match(src, /messages_attachment_body/);
    const globalSearchRoute = readFileSync(path.join(process.cwd(), "src/app/api/search/route.ts"), "utf8");
    assert.match(globalSearchRoute, /searchAuthorizedMessages/);
    assert.match(globalSearchRoute, /\/dashboard\/messages\?thread=/);
    const messageServiceSrc = readFileSync(
      path.join(process.cwd(), "src/services/messages/message.service.ts"),
      "utf8"
    );
    assert.match(messageServiceSrc, /async searchAuthorizedMessages/);
    assert.match(messageServiceSrc, /deletedAt: null/);
    assert.match(messageServiceSrc, /groupThreadIdsForUser/);
    assert.match(messageServiceSrc, /threadId: \{ startsWith: "group:" \}/);
  });

  it("lazy-loads historical voice waveforms until playback starts", () => {
    const src = readFileSync(
      path.join(process.cwd(), "src/components/messages/voice-attachment-player.tsx"),
      "utf8"
    );
    assert.match(src, /waveformRequested/);
    assert.match(src, /preload="metadata"/);
  });

  it("recovers failed voice uploads and sends without a second attachment identity", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    const media = readFileSync(path.join(process.cwd(), "src/app/api/v2/media/[attachmentId]/route.ts"), "utf8");
    assert.match(inbox, /retryFailedMessage/);
    assert.match(inbox, /messages_retry_upload/);
    assert.match(inbox, /download=1/);
    assert.match(media, /download === "1"|download=1|searchParams.get\("download"\)/);
  });

  it("reuses a client message nonce so a retried send does not create a second row", () => {
    const route = readFileSync(path.join(process.cwd(), "src/app/api/messages/route.ts"), "utf8");
    const service = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    assert.match(route, /clientMessageId/);
    assert.match(service, /celeme:msg-client:/);
    assert.match(inbox, /clientMessageId/);
    assert.match(service, /queued.deduplicated/);
    assert.match(route, /replyToLead\(/);
    assert.match(route, /clientMessageId: body.clientMessageId/);
  });

  it("keeps calling labels off the current customer inbox", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    const storyboard = readFileSync(path.join(process.cwd(), "src/lib/celeventic-guide/storyboards/index.ts"), "utf8");
    assert.equal(inbox.includes("messages_call_audio"), false);
    assert.equal(inbox.includes("messages_call_video"), false);
    assert.equal(inbox.includes("messages_call_history"), false);
    assert.equal(storyboard.includes("calling"), false);
    const page = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/page.tsx"), "utf8");
    const hub = readFileSync(path.join(process.cwd(), "src/app/dashboard/ecosystem/ecosystem-hub-client.tsx"), "utf8");
    assert.equal(page.includes("CeleMeCallPanel"), false);
    assert.equal(page.includes("/api/messages/calls"), false);
    assert.equal(hub.includes("messages_calls_unavailable"), false);
    assert.equal(inbox.includes("messages_calls_unavailable"), false);
  });

  it("does not let admin settings activate calling", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/admin/celeme/settings/route.ts"), "utf8");
    assert.match(src, /ordinary|Calling remains deferred|cannot activate calling/i);
    assert.match(src, /requireAdminSession/);
    assert.match(src, /CELEME_CALLS_FOUNDER_ACTIVATION/);
    assert.match(src, /privateMediaAsset.aggregate/);
    const admin = readFileSync(path.join(process.cwd(), "src/app/admin/celeme/admin-celeme-client.tsx"), "utf8");
    assert.match(admin, /copy.threadLabel/);
    assert.match(admin, /copy.messageLabel/);
    assert.match(admin, /localizeRegistry/);
    assert.match(admin, /TURN_NOT_CONFIGURED/);
    assert.equal(admin.includes("thread {row.threadId"), false);
  });

  it("retires an unreferenced messaging attachment after the last message is deleted", () => {
    const src = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    const start = src.indexOf("async softDeleteMessage");
    const body = src.slice(start, src.indexOf("async editMessage", start));
    assert.match(body, /privateMediaAsset.updateMany/);
    assert.match(body, /attachmentId: message.attachmentId, deletedAt: null/);
  });

  it("keeps the customer microphone hidden until voice configuration loads", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    assert.match(inbox, /const \[voiceEnabled, setVoiceEnabled\] = useState\(false\)/);
    assert.match(inbox, /setVoiceEnabled\(false\)/);
    assert.equal(inbox.includes("const [voiceEnabled, setVoiceEnabled] = useState(true)"), false);
  });

  it("withholds deferred calling events from the customer realtime stream", () => {
    const stream = readFileSync(path.join(process.cwd(), "src/app/api/v2/realtime/stream/route.ts"), "utf8");
    assert.match(stream, /shouldDeliverCeleMeCustomerRealtimeEvent/);
    assert.equal(shouldDeliverCeleMeCustomerRealtimeEvent("celeme.call.invite", { CELEME_CALLS_ENABLED: "false" }), false);
    assert.equal(
      shouldDeliverCeleMeCustomerRealtimeEvent("celeme.call.signal", {
        CELEME_CALLS_ENABLED: "true",
      }),
      false
    );
    assert.equal(shouldDeliverCeleMeCustomerRealtimeEvent("celeme.message.created", { CELEME_CALLS_ENABLED: "false" }), true);
    assert.equal(
      shouldDeliverCeleMeCustomerRealtimeEvent("celeme.call.invite", {
        CELEME_CALLS_ENABLED: "true",
        CELEME_CALLS_FOUNDER_ACTIVATION: "APPROVED",
      }),
      true
    );
  });

  it("pins a message through the existing reaction store", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    assert.match(inbox, /MESSAGE_PIN_EMOJI/);
    assert.match(inbox, /messages_pin_message/);
    assert.match(inbox, /messages_unpin_message/);
  });

  it("updates the live recording waveform more often than once per second", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/messages/celeme-voice-recorder.tsx"), "utf8");
    assert.match(src, /elapsedMsRef/);
    assert.match(src, /\}, 100\);/);
  });

  it("releases recording, playback, and pending attachments when the conversation changes", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    const player = readFileSync(
      path.join(process.cwd(), "src/components/messages/voice-attachment-player.tsx"),
      "utf8"
    );
    assert.match(inbox, /key=\{`\$\{activeThread\}:\$\{composerEpoch\}`\}/);
    assert.match(inbox, /discardUploadRef/);
    assert.match(inbox, /uploadXhrRef.current.abort\(\)/);
    assert.match(inbox, /setPendingAttachmentId\(null\)/);
    assert.match(player, /el\.pause\(\)/);
    assert.match(player, /el\.removeAttribute\("src"\)/);
  });

  it("keeps a recorded voice message in preview until send uploads it", () => {
    const inbox = readFileSync(path.join(process.cwd(), "src/app/dashboard/messages/messages-client.tsx"), "utf8");
    const recorder = readFileSync(path.join(process.cwd(), "src/components/messages/celeme-voice-recorder.tsx"), "utf8");
    assert.match(inbox, /setPendingVoiceFile\(file\)/);
    assert.match(inbox, /if \(voiceFileSnapshot && !attachmentSnapshot\)/);
    assert.equal(inbox.includes("uploadAttachment(file, { purpose: \"voice\", durationSeconds })"), false);
    assert.match(inbox, /localizeUploadError/);
    assert.match(inbox, /ecosystem.messages_voice_too_large/);
    assert.match(recorder, /messages_voice_too_large/);
    assert.match(recorder, /maxBytes/);
    assert.match(inbox, /voiceAllowedMimeTypes/);
  });
});
