"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

type ReportRow = {
  id: string;
  reporterUserId: string;
  targetUserId: string | null;
  threadId: string | null;
  messageId: string | null;
  category: string;
  details: string | null;
  status: string;
  createdAt: string;
};

type Payload = {
  page: number;
  total: number;
  pages: number;
  items: ReportRow[];
  unrestrictedPrivateMessages: boolean;
};

const COPY = {
  en: {
    title: "CeleMe safety reports",
    lead: "Report metadata only. Private message bodies are not loaded.",
    loadFail: "Could not load CeleMe reports.",
    empty: "No reports in this page.",
    previous: "Previous",
    next: "Next",
    reviewed: "Mark reviewed",
    dismissed: "Dismiss",
    reopen: "Reopen",
    privateOff: "Private messages stay closed to this view.",
    callingTitle: "Calling capability registry",
    callingPreserved: "Implementation preserved. Ordinary administrators cannot activate calling.",
    callingOps: "Current release does not purchase or provision paid calling infrastructure.",
    voiceTitle: "Voice messages",
    voiceOps: "Uploads use the existing private media vault. Send rate limits and safety reports remain the abuse controls. Transcription stays off, so no external AI provider is called.",
    voiceAvailable: "Voice messages available",
    voiceDuration: "Maximum recording duration (seconds)",
    voiceSize: "Maximum upload size (bytes)",
    voiceFormats: "Allowed audio formats",
    voiceRetention: "Retention days (blank keeps the existing media policy)",
    voiceAiOff: "Transcription and translation stay off until consent, provider availability, and policy approval.",
    voiceStorage: "Stored voice assets",
    voiceSave: "Save voice settings",
    scanTitle: "Private media scanning",
    scanLead: "Uploads stay unavailable until ClamAV marks them clean. Administrators cannot mark files clean by hand.",
    scanPending: "Pending scan",
    scanClean: "Clean",
    scanQuarantined: "Quarantined",
    scanBlocked: "Blocked",
    scanUnavailable: "Scanner unavailable. Files remain pending.",
    scanRetry: "Retry pending scans",
    scanOldest: "Oldest pending upload",
    threadLabel: "thread",
    messageLabel: "message",
    settingsFail: "Could not save CeleMe voice settings.",
    registry: {
      "DEFERRED — NOT AVAILABLE TO CUSTOMERS": "DEFERRED — NOT AVAILABLE TO CUSTOMERS",
      PRESERVED: "Implementation preserved",
      DEFERRED: "Deferred",
      TURN_URLS_PRESENT: "TURN URLs present",
      TURN_NOT_CONFIGURED: "TURN not configured",
      PARTIAL: "Partial",
      "PARTIAL — E2EE not claimed": "Partial — end-to-end encryption is not claimed",
      "ISOLATED SIGNALING ONLY": "Isolated signaling only",
      "NOT AVAILABLE TO CUSTOMERS": "Not available to customers",
      WebRTC: "WebRTC",
      signaling: "Signaling",
      TURN: "TURN",
      "SFU for group media": "SFU for group media",
      "Do not purchase or provision paid calling infrastructure for the current release":
        "Do not purchase or provision paid calling infrastructure for the current release",
      "TURN and SFU capacity remain future activation items":
        "TURN and SFU capacity remain future activation items",
      "Physical-device audio and video acceptance is still required before commercial use":
        "Physical-device audio and video acceptance is still required before commercial use",
      "Founder approval": "Founder approval",
      "Verified TURN/SFU infrastructure": "Verified TURN/SFU infrastructure",
      "Verified infrastructure": "Verified infrastructure",
      "Appropriate provider configuration": "Appropriate provider configuration",
      "Security acceptance": "Security acceptance",
      "Physical-device testing": "Physical-device testing",
      "Physical-device audio and video transmission": "Physical-device audio and video transmission",
      "Actual audio and video transmission verification":
        "Actual audio and video transmission verification",
      "Performance acceptance": "Performance acceptance",
      "Approved production release": "Approved production release",
    },
    reportStatus: {
      OPEN: "Open",
      REVIEWED: "Reviewed",
      DISMISSED: "Dismissed",
    },
  },
  fr: {
    title: "Signalements de sécurité CeleMe",
    lead: "Métadonnées de signalement uniquement. Le corps des messages privés n’est pas chargé.",
    loadFail: "Impossible de charger les signalements CeleMe.",
    empty: "Aucun signalement sur cette page.",
    previous: "Précédent",
    next: "Suivant",
    reviewed: "Marquer comme examiné",
    dismissed: "Classer",
    reopen: "Rouvrir",
    privateOff: "Les messages privés restent fermés dans cette vue.",
    callingTitle: "Registre des capacités d’appel",
    callingPreserved: "L’implémentation est conservée. Un administrateur ordinaire ne peut pas activer les appels.",
    callingOps: "La version actuelle n’achète ni ne provisionne d’infrastructure d’appel payante.",
    voiceTitle: "Messages vocaux",
    voiceOps: "Les envois utilisent le coffre média privé existant. Les limites d’envoi et les signalements restent les contrôles d’abus. La transcription reste désactivée, donc aucun prestataire d’IA externe n’est appelé.",
    voiceAvailable: "Messages vocaux disponibles",
    voiceDuration: "Durée maximale d’enregistrement (secondes)",
    voiceSize: "Taille maximale d’envoi (octets)",
    voiceFormats: "Formats audio autorisés",
    voiceRetention: "Jours de conservation (vide conserve la politique média existante)",
    voiceAiOff: "La transcription et la traduction restent désactivées jusqu’au consentement, à la disponibilité du prestataire et à l’approbation de la politique.",
    voiceStorage: "Fichiers vocaux stockés",
    voiceSave: "Enregistrer les réglages vocaux",
    scanTitle: "Analyse des médias privés",
    scanLead: "Les envois restent indisponibles jusqu’à ce que ClamAV les marque comme sains. Un administrateur ne peut pas les marquer sains à la main.",
    scanPending: "En attente d’analyse",
    scanClean: "Sain",
    scanQuarantined: "Mis en quarantaine",
    scanBlocked: "Bloqué",
    scanUnavailable: "Analyseur indisponible. Les fichiers restent en attente.",
    scanRetry: "Relancer les analyses en attente",
    scanOldest: "Plus ancien envoi en attente",
    threadLabel: "conversation",
    messageLabel: "message",
    settingsFail: "Impossible d’enregistrer les réglages vocaux CeleMe.",
    registry: {
      "DEFERRED — NOT AVAILABLE TO CUSTOMERS": "DIFFÉRÉ — NON DISPONIBLE POUR LES CLIENTS",
      PRESERVED: "Implémentation conservée",
      DEFERRED: "Différé",
      TURN_URLS_PRESENT: "URL TURN présentes",
      TURN_NOT_CONFIGURED: "TURN non configuré",
      PARTIAL: "Partiel",
      "PARTIAL — E2EE not claimed": "Partiel — le chiffrement de bout en bout n’est pas revendiqué",
      "ISOLATED SIGNALING ONLY": "Signalisation isolée uniquement",
      "NOT AVAILABLE TO CUSTOMERS": "Non disponible pour les clients",
      WebRTC: "WebRTC",
      signaling: "Signalisation",
      TURN: "TURN",
      "SFU for group media": "SFU pour les médias de groupe",
      "Do not purchase or provision paid calling infrastructure for the current release":
        "Ne pas acheter ni provisionner d’infrastructure d’appel payante pour la version actuelle",
      "TURN and SFU capacity remain future activation items":
        "La capacité TURN et SFU reste un élément d’activation future",
      "Physical-device audio and video acceptance is still required before commercial use":
        "L’acceptation audio et vidéo sur appareil physique reste requise avant un usage commercial",
      "Founder approval": "Approbation du fondateur",
      "Verified TURN/SFU infrastructure": "Infrastructure TURN/SFU vérifiée",
      "Verified infrastructure": "Infrastructure vérifiée",
      "Appropriate provider configuration": "Configuration fournisseur appropriée",
      "Security acceptance": "Acceptation de sécurité",
      "Physical-device testing": "Tests sur appareil physique",
      "Physical-device audio and video transmission": "Transmission audio et vidéo sur appareil physique",
      "Actual audio and video transmission verification":
        "Vérification réelle de la transmission audio et vidéo",
      "Performance acceptance": "Acceptation des performances",
      "Approved production release": "Publication de production approuvée",
    },
    reportStatus: {
      OPEN: "Ouvert",
      REVIEWED: "Examiné",
      DISMISSED: "Classé",
    },
  },
  zh: {
    title: "CeleMe 安全举报",
    lead: "仅显示举报元数据。不会加载私信正文。",
    loadFail: "无法加载 CeleMe 举报。",
    empty: "本页没有举报。",
    previous: "上一页",
    next: "下一页",
    reviewed: "标为已审",
    dismissed: "驳回",
    reopen: "重新打开",
    privateOff: "此视图不会打开私信。",
    callingTitle: "通话能力登记",
    callingPreserved: "实现已保留。普通管理员无法启用通话。",
    callingOps: "当前版本不会购买或开通付费通话基础设施。",
    voiceTitle: "语音消息",
    voiceOps: "上传使用现有的私有媒体库。发送频率限制和安全举报仍是防滥用控制。转录保持关闭，因此不会把录音发送给外部人工智能服务。",
    voiceAvailable: "语音消息可用",
    voiceDuration: "最长录音时长（秒）",
    voiceSize: "最大上传大小（字节）",
    voiceFormats: "允许的音频格式",
    voiceRetention: "保留天数（留空则沿用现有媒体策略）",
    voiceAiOff: "在获得同意、服务可用并批准策略之前，转录和翻译保持关闭。",
    voiceStorage: "已存储的语音文件",
    voiceSave: "保存语音设置",
    scanTitle: "私有媒体扫描",
    scanLead: "上传文件在 ClamAV 判定为安全之前不可访问。管理员不能手动把文件标为安全。",
    scanPending: "等待扫描",
    scanClean: "安全",
    scanQuarantined: "已隔离",
    scanBlocked: "已阻止",
    scanUnavailable: "扫描器不可用。文件保持等待状态。",
    scanRetry: "重试待扫描文件",
    scanOldest: "最早待处理上传",
    threadLabel: "会话",
    messageLabel: "消息",
    settingsFail: "无法保存 CeleMe 语音设置。",
    registry: {
      "DEFERRED — NOT AVAILABLE TO CUSTOMERS": "已延期 — 不对客户开放",
      PRESERVED: "实现已保留",
      DEFERRED: "已延期",
      TURN_URLS_PRESENT: "已配置 TURN 地址",
      TURN_NOT_CONFIGURED: "未配置 TURN",
      PARTIAL: "部分完成",
      "PARTIAL — E2EE not claimed": "部分完成 — 未宣称端到端加密",
      "ISOLATED SIGNALING ONLY": "仅隔离信令",
      "NOT AVAILABLE TO CUSTOMERS": "不对客户开放",
      WebRTC: "WebRTC",
      signaling: "信令",
      TURN: "TURN",
      "SFU for group media": "群组媒体 SFU",
      "Do not purchase or provision paid calling infrastructure for the current release":
        "当前版本不购买或开通付费通话基础设施",
      "TURN and SFU capacity remain future activation items":
        "TURN 与 SFU 容量仍属未来启用事项",
      "Physical-device audio and video acceptance is still required before commercial use":
        "商用前仍需完成真机音视频验收",
      "Founder approval": "创始人批准",
      "Verified TURN/SFU infrastructure": "已验证的 TURN/SFU 基础设施",
      "Verified infrastructure": "已验证的基础设施",
      "Appropriate provider configuration": "适当的服务商配置",
      "Security acceptance": "安全验收",
      "Physical-device testing": "真机测试",
      "Physical-device audio and video transmission": "真机音视频传输",
      "Actual audio and video transmission verification": "实际音视频传输验证",
      "Performance acceptance": "性能验收",
      "Approved production release": "已批准的生产发布",
    },
    reportStatus: {
      OPEN: "待处理",
      REVIEWED: "已审阅",
      DISMISSED: "已驳回",
    },
  },
} as const;

function copyFor(locale: string) {
  const base = locale.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "fr") return COPY.fr;
  if (base === "zh") return COPY.zh;
  return COPY.en;
}

function localizeRegistry(copy: (typeof COPY)[keyof typeof COPY], value: string) {
  return copy.registry[value as keyof typeof copy.registry] ?? value;
}

function localizeAdminError(copy: (typeof COPY)[keyof typeof COPY], error?: string) {
  if (error === "Calling remains deferred. An administrator cannot activate calling with a toggle.") {
    return copy.callingPreserved;
  }
  if (error === "Voice-message settings failed validation." || error === "Invalid settings payload") {
    return copy.settingsFail;
  }
  return copy.loadFail;
}

type CallingRegistry = {
  classification: string;
  customerAvailable: boolean;
  ordinaryAdminCanActivate: boolean;
  implementationPreserved: boolean;
  implementationStatus: string;
  featureAvailability: string;
  providerConfigurationStatus: string;
  infrastructureDependencies: string[];
  technicalReadiness: string;
  securityReadiness: string;
  testingReadiness: string;
  commercialReadiness: string;
  estimatedOperationalRequirements: string[];
  outstandingBlockers: string[];
  activationRequirements: string[];
};

type VoiceConfig = {
  enabled: boolean;
  maxDurationSeconds: number;
  maxBytes: number;
  allowedMimeTypes: string[];
  transcriptionEnabled: boolean;
  translationEnabled: boolean;
  retentionDays: number | null;
};

const VOICE_FORMATS = ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg"] as const;

export function AdminCeleMeClient() {
  const { locale } = useLocale();
  const copy = copyFor(locale);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [calling, setCalling] = useState<CallingRegistry | null>(null);
  const [voice, setVoice] = useState<VoiceConfig | null>(null);
  const [storage, setStorage] = useState<{ assetCount: number; totalBytes: number } | null>(null);
  const [savingVoice, setSavingVoice] = useState(false);
  const [scanQueue, setScanQueue] = useState<{
    scanner: { available: boolean };
    counts: { pending: number; clean: number; quarantined: number; blocked: number };
    oldestPending: { id: string; createdAt: string; ageMs: number } | null;
  } | null>(null);
  const [scanning, setScanning] = useState(false);

  async function load(nextPage: number) {
    const res = await fetch(`/api/admin/celeme/reports?page=${nextPage}&limit=20`);
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Payload; error?: string } | null;
    if (!res.ok || !json?.success || !json.data) {
      setError(localizeAdminError(copy, json?.error));
      return;
    }
    setError(null);
    setData(json.data);
  }

  useEffect(() => {
    void load(page).catch(() => setError(copy.loadFail));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    void fetch("/api/admin/celeme/settings")
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: { calling?: CallingRegistry; voice?: VoiceConfig; storage?: { assetCount: number; totalBytes: number } } }) => {
        if (json.success && json.data?.calling) setCalling(json.data.calling);
        if (json.success && json.data?.voice) setVoice(json.data.voice);
        if (json.success && json.data?.storage) setStorage(json.data.storage);
      })
      .catch(() => undefined);
    void fetch("/api/admin/media-scans")
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: typeof scanQueue }) => {
        if (json.success && json.data) setScanQueue(json.data);
      })
      .catch(() => undefined);
  }, []);

  async function retryScans() {
    setScanning(true);
    try {
      const res = await fetch("/api/admin/media-scans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ limit: 10 }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { snapshot?: typeof scanQueue };
        error?: string;
      } | null;
      if (!res.ok || !json?.success || !json.data?.snapshot) {
        setError(json?.error || copy.loadFail);
        return;
      }
      setScanQueue(json.data.snapshot);
    } finally {
      setScanning(false);
    }
  }

  async function saveVoice() {
    if (!voice) return;
    setSavingVoice(true);
    try {
      const res = await fetch("/api/admin/celeme/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ voice }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { voice?: VoiceConfig; storage?: { assetCount: number; totalBytes: number } };
        error?: string;
      } | null;
      if (!res.ok || !json?.success || !json.data?.voice) {
        setError(localizeAdminError(copy, json?.error));
        return;
      }
      setVoice(json.data.voice);
      if (json.data.storage) setStorage(json.data.storage);
    } finally {
      setSavingVoice(false);
    }
  }

  async function setStatus(id: string, status: "OPEN" | "REVIEWED" | "DISMISSED") {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/celeme/reports", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(localizeAdminError(copy, json?.error));
        return;
      }
      await load(page);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{copy.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{copy.lead}</p>
        <p className="mt-1 text-xs text-slate-500">{copy.privateOff}</p>
      </div>
      {calling ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold text-slate-900">{copy.callingTitle}</h2>
          <p className="mt-1">{localizeRegistry(copy, calling.classification)}</p>
          <p className="mt-1 text-xs text-slate-500">{copy.callingPreserved}</p>
          <p className="mt-1 text-xs text-slate-500">{copy.callingOps}</p>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            <li>{localizeRegistry(copy, calling.implementationStatus)}</li>
            <li>{localizeRegistry(copy, calling.featureAvailability)}</li>
            <li>{localizeRegistry(copy, calling.providerConfigurationStatus)}</li>
            <li>{localizeRegistry(copy, calling.technicalReadiness)}</li>
            <li>{localizeRegistry(copy, calling.securityReadiness)}</li>
            <li>{localizeRegistry(copy, calling.testingReadiness)}</li>
            <li>{localizeRegistry(copy, calling.commercialReadiness)}</li>
          </ul>
          <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
            {calling.infrastructureDependencies.map((item) => (
              <li key={`dep:${item}`}>{localizeRegistry(copy, item)}</li>
            ))}
            {calling.estimatedOperationalRequirements.map((item) => (
              <li key={`ops:${item}`}>{localizeRegistry(copy, item)}</li>
            ))}
            {calling.outstandingBlockers.map((item) => (
              <li key={`block:${item}`}>{localizeRegistry(copy, item)}</li>
            ))}
            {calling.activationRequirements.map((item) => (
              <li key={`req:${item}`}>{localizeRegistry(copy, item)}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {voice ? (
        <section className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold text-slate-900">{copy.voiceTitle}</h2>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={voice.enabled}
              onChange={(e) => setVoice({ ...voice, enabled: e.target.checked })}
            />
            {copy.voiceAvailable}
          </label>
          <label className="block">
            {copy.voiceDuration}
            <input
              type="number"
              className="mt-1 w-full rounded-lg border px-2 py-1"
              value={voice.maxDurationSeconds}
              onChange={(e) => setVoice({ ...voice, maxDurationSeconds: Number(e.target.value) })}
            />
          </label>
          <label className="block">
            {copy.voiceSize}
            <input
              type="number"
              className="mt-1 w-full rounded-lg border px-2 py-1"
              value={voice.maxBytes}
              onChange={(e) => setVoice({ ...voice, maxBytes: Number(e.target.value) })}
            />
          </label>
          <fieldset className="space-y-1">
            <legend>{copy.voiceFormats}</legend>
            {VOICE_FORMATS.map((mime) => (
              <label key={mime} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={voice.allowedMimeTypes.includes(mime)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...voice.allowedMimeTypes, mime]
                      : voice.allowedMimeTypes.filter((item) => item !== mime);
                    setVoice({ ...voice, allowedMimeTypes: next });
                  }}
                />
                {mime}
              </label>
            ))}
          </fieldset>
          <label className="block">
            {copy.voiceRetention}
            <input
              type="number"
              className="mt-1 w-full rounded-lg border px-2 py-1"
              value={voice.retentionDays ?? ""}
              onChange={(e) =>
                setVoice({
                  ...voice,
                  retentionDays: e.target.value.trim() ? Number(e.target.value) : null,
                })
              }
            />
          </label>
          <p className="text-xs text-slate-500">{copy.voiceAiOff}</p>
          <p className="text-xs text-slate-500">{copy.voiceOps}</p>
          {storage ? (
            <p className="text-xs text-slate-500">
              {copy.voiceStorage}: {storage.assetCount} · {storage.totalBytes} B
            </p>
          ) : null}
          <button
            type="button"
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
            disabled={savingVoice}
            onClick={() => void saveVoice()}
          >
            {copy.voiceSave}
          </button>
        </section>
      ) : null}
      {scanQueue ? (
        <section className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold text-slate-900">{copy.scanTitle}</h2>
          <p className="text-xs text-slate-500">{copy.scanLead}</p>
          {!scanQueue.scanner.available ? <p className="text-xs text-amber-700">{copy.scanUnavailable}</p> : null}
          <p>
            {copy.scanPending}: {scanQueue.counts.pending} · {copy.scanClean}: {scanQueue.counts.clean} ·{" "}
            {copy.scanQuarantined}: {scanQueue.counts.quarantined} · {copy.scanBlocked}: {scanQueue.counts.blocked}
          </p>
          {scanQueue.oldestPending ? (
            <p className="text-xs text-slate-500">
              {copy.scanOldest}: {scanQueue.oldestPending.createdAt}
            </p>
          ) : null}
          <button
            type="button"
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
            disabled={scanning}
            onClick={() => void retryScans()}
          >
            {copy.scanRetry}
          </button>
        </section>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {(data?.items ?? []).length === 0 && data ? <p className="text-sm text-slate-600">{copy.empty}</p> : null}
      <ul className="space-y-3">
        {(data?.items ?? []).map((row) => (
          <li key={row.id} className="rounded-xl border border-slate-200 p-3 text-sm">
            <p className="font-semibold text-slate-900">
              {row.category} · {copy.reportStatus[row.status as keyof typeof copy.reportStatus] ?? row.status}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {row.reporterUserId}
              {row.targetUserId ? ` → ${row.targetUserId}` : ""}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {copy.threadLabel} {row.threadId ?? "—"} · {copy.messageLabel} {row.messageId ?? "—"} · {row.createdAt}
            </p>
            {row.details ? <p className="mt-2 text-slate-700">{row.details}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "REVIEWED"}
                onClick={() => void setStatus(row.id, "REVIEWED")}
              >
                {copy.reviewed}
              </button>
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "DISMISSED"}
                onClick={() => void setStatus(row.id, "DISMISSED")}
              >
                {copy.dismissed}
              </button>
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-xs disabled:opacity-50"
                disabled={busyId === row.id || row.status === "OPEN"}
                onClick={() => void setStatus(row.id, "OPEN")}
              >
                {copy.reopen}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          {copy.previous}
        </button>
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={!data || page >= data.pages}
          onClick={() => setPage((p) => p + 1)}
        >
          {copy.next}
        </button>
      </div>
    </div>
  );
}
