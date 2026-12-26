import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

const COPY = {
  kicker: {
    en: "CeleYou · premium channel",
    fr: "CeleYou · canal premium",
    zh: "CeleYou · 高级通道",
  },
  pageLead: {
    en: "Pay to activate, bind a CeleYou card, and consent. When matching is live, a palm scan opens the same public page as Smart QR and NFC.",
    fr: "Payez pour activer, liez une carte CeleYou et donnez votre consentement. Lorsque la reconnaissance est active, un scan de paume ouvre la même page publique que le Smart QR et le NFC.",
    zh: "付费开通、绑定 CeleYou 名片并完成同意。识别上线后，手掌扫描会打开与 Smart QR 和 NFC 相同的公开页。",
  },
  studioBack: { en: "← CeleYou studio", fr: "← Studio CeleYou", zh: "← CeleYou 工作室" },
  guestScanner: { en: "Guest scanner /palm", fr: "Scanner invité /palm", zh: "访客扫描 /palm" },
  loading: { en: "Loading CelePalm…", fr: "Chargement de CelePalm…", zh: "正在加载 CelePalm…" },
  channelTitle: { en: "CeleYou channel · CelePalm", fr: "Canal CeleYou · CelePalm", zh: "CeleYou 通道 · CelePalm" },
  matchingReady: { en: "Matching ready", fr: "Reconnaissance prête", zh: "识别已就绪" },
  matchingGated: { en: "Matching gated", fr: "Reconnaissance bloquée", zh: "识别未开通" },
  addonActive: { en: "Add-on active", fr: "Option active", zh: "附加服务已开通" },
  addonInactive: { en: "Add-on inactive", fr: "Option inactive", zh: "附加服务未开通" },
  bindTitle: { en: "1. Bind a CeleYou card", fr: "1. Lier une carte CeleYou", zh: "1. 绑定 CeleYou 名片" },
  bindHint: {
    en: "A successful palm match will open this card’s public page — same destination as Smart QR (/c/…) and NFC.",
    fr: "Une correspondance de paume réussie ouvrira la page publique de cette carte — même destination que le Smart QR (/c/…) et le NFC.",
    zh: "手掌匹配成功后将打开此名片的公开页——与 Smart QR（/c/…）和 NFC 相同。",
  },
  cardActive: { en: "Active", fr: "Active", zh: "已开通" },
  cardInactive: { en: "Inactive", fr: "Inactive", zh: "未开通" },
  noCard: { en: "No CeleYou yet.", fr: "Pas encore de CeleYou.", zh: "还没有 CeleYou。" },
  createCard: { en: "Create a card", fr: "Créer une carte", zh: "创建名片" },
  noCardTail: { en: "first, then return here.", fr: "d’abord, puis revenez ici.", zh: "，然后再回到这里。" },
  activateTitle: { en: "2. Activate CelePalm (premium)", fr: "2. Activer CelePalm (premium)", zh: "2. 开通 CelePalm（高级）" },
  activateHint: {
    en: "Pay once for {months} months on the selected CeleYou. Biometric enrollment stays separate and gated.",
    fr: "Payez une fois pour {months} mois sur le CeleYou sélectionné. L’enrôlement biométrique reste séparé et bloqué.",
    zh: "为所选 CeleYou 一次性支付 {months} 个月。生物特征登记仍单独关闭。",
  },
  alreadyActive: { en: "Already active", fr: "Déjà active", zh: "已开通" },
  activatePay: { en: "Activate · GHS {price}", fr: "Activer · GHS {price}", zh: "开通 · GHS {price}" },
  billing: { en: "CeleYou billing", fr: "Facturation CeleYou", zh: "CeleYou 账单" },
  consentTitle: { en: "3. Consent", fr: "3. Consentement", zh: "3. 同意" },
  consentPurpose: {
    en: "Purpose: authorize revealing your CeleYou public profile after a palm match.",
    fr: "Objet : autoriser l’affichage de votre profil public CeleYou après une correspondance de paume.",
    zh: "用途：在手掌匹配后授权展示您的 CeleYou 公开资料。",
  },
  consentAlts: {
    en: "Alternatives: Smart QR, NFC, public link.",
    fr: "Alternatives : Smart QR, NFC, lien public.",
    zh: "替代方式：Smart QR、NFC、公开链接。",
  },
  consentWithdraw: {
    en: "Withdraw anytime. Policy {version}.",
    fr: "Retrait possible à tout moment. Politique {version}.",
    zh: "可随时撤回。政策 {version}。",
  },
  consentCheckbox: {
    en: "I understand CelePalm reveals my public CeleYou, and real templates are not stored until matching is live.",
    fr: "Je comprends que CelePalm révèle mon CeleYou public, et que les vrais modèles ne sont pas stockés tant que la reconnaissance n’est pas active.",
    zh: "我理解 CelePalm 会展示我的公开 CeleYou，在识别上线前不会存储真实模板。",
  },
  consentRequired: {
    en: "Accept biometric consent first.",
    fr: "Acceptez d’abord le consentement biométrique.",
    zh: "请先接受生物特征同意。",
  },
  enrollTitle: { en: "4. Enroll palms (lab)", fr: "4. Enrôler les paumes (labo)", zh: "4. 登记手掌（实验室）" },
  enrollHint: {
    en: "Enrollment UI flag is on. Capture still refuses until the matcher is configured.",
    fr: "L’interface d’enrôlement est activée. La capture refuse encore tant que le moteur n’est pas configuré.",
    zh: "登记界面开关已打开。在匹配器配置完成前，采集仍会拒绝。",
  },
  enrollLeft: { en: "Enroll left", fr: "Enrôler la gauche", zh: "登记左手" },
  enrollRight: { en: "Enroll right", fr: "Enrôler la droite", zh: "登记右手" },
  enrollOff: {
    en: "Enrollment camera UI is off (NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI). Product activation and consent still work.",
    fr: "L’interface caméra d’enrôlement est désactivée (NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI). L’activation et le consentement fonctionnent toujours.",
    zh: "登记摄像头界面已关闭（NEXT_PUBLIC_CELEPALM_ENROLLMENT_UI）。开通与同意仍可使用。",
  },
  guestFooter: {
    en: "Guest scanner:",
    fr: "Scanner invité :",
    zh: "访客扫描：",
  },
  guestFooterTail: {
    en: "— when matching is live, a hit opens the bound CeleYou short URL.",
    fr: "— lorsque la reconnaissance est active, une correspondance ouvre l’URL courte CeleYou liée.",
    zh: "— 识别上线后，匹配成功会打开已绑定的 CeleYou 短链。",
  },
  scanTitle: { en: "Scan a palm", fr: "Scanner une paume", zh: "扫描手掌" },
  scanLead: {
    en: "When recognition is live, a match opens the host’s public CeleYou page — the same destination as their Smart QR and NFC tap.",
    fr: "Lorsque la reconnaissance est active, une correspondance ouvre la page CeleYou publique de l’hôte — même destination que son Smart QR et son NFC.",
    zh: "识别上线后，匹配成功会打开主人的公开 CeleYou 页——与其 Smart QR 和 NFC 轻触相同。",
  },
  presentPalm: { en: "Present palm", fr: "Présenter la paume", zh: "出示手掌" },
  scanning: { en: "Scanning…", fr: "Scan…", zh: "正在扫描…" },
  scanFailed: { en: "Scan could not start.", fr: "Le scan n’a pas pu démarrer.", zh: "无法开始扫描。" },
  matcherOff: {
    en: "Palm recognition is not live on this scanner yet. Use Smart QR or NFC — they open the same CeleYou page.",
    fr: "La reconnaissance de paume n’est pas encore active sur ce scanner. Utilisez le Smart QR ou le NFC — ils ouvrent la même page CeleYou.",
    zh: "此扫描器尚未开通手掌识别。请使用 Smart QR 或 NFC——它们打开同一 CeleYou 页。",
  },
  noMatch: { en: "No match.", fr: "Aucune correspondance.", zh: "未匹配。" },
  hostsManage: { en: "Hosts manage CelePalm from", fr: "Les hôtes gèrent CelePalm depuis", zh: "主办方在此管理 CelePalm：" },
  channelLink: { en: "CeleYou → CelePalm", fr: "CeleYou → CelePalm", zh: "CeleYou → CelePalm" },
  rateLimited: {
    en: "Too many scan attempts. Wait a moment and try again.",
    fr: "Trop de tentatives de scan. Patientez un instant puis réessayez.",
    zh: "扫描尝试过多。请稍候再试。",
  },
  activatedCallback: {
    en: "CelePalm add-on activated. Bind consent when you are ready to enroll.",
    fr: "Option CelePalm activée. Enregistrez le consentement lorsque vous êtes prêt à enrôler.",
    zh: "CelePalm 附加服务已开通。准备登记时再完成同意。",
  },
  consentSaveFail: {
    en: "Consent was not saved. No palm was stored.",
    fr: "Le consentement n’a pas été enregistré. Aucune paume n’a été stockée.",
    zh: "同意未保存。未存储任何手掌。",
  },
  consentRecorded: {
    en: "Consent recorded. No palm image or template was stored.",
    fr: "Consentement enregistré. Aucune image ni modèle de paume n’a été stocké.",
    zh: "同意已记录。未存储手掌图像或模板。",
  },
  consentCleared: {
    en: "Palm sharing disabled. Consent cleared.",
    fr: "Partage de paume désactivé. Consentement retiré.",
    zh: "手掌共享已关闭。同意已清除。",
  },
  bindFail: { en: "Could not bind card.", fr: "Impossible de lier la carte.", zh: "无法绑定名片。" },
  bindOk: {
    en: "CeleYou card bound for CelePalm reveals.",
    fr: "Carte CeleYou liée pour les révélations CelePalm.",
    zh: "已绑定用于 CelePalm 展示的 CeleYou 名片。",
  },
  chooseCard: { en: "Choose a CeleYou card first.", fr: "Choisissez d’abord une carte CeleYou.", zh: "请先选择一张 CeleYou 名片。" },
  alreadyOnCard: {
    en: "CelePalm is already active on this CeleYou.",
    fr: "CelePalm est déjà active sur ce CeleYou.",
    zh: "此 CeleYou 已开通 CelePalm。",
  },
  activatedOnCard: {
    en: "CelePalm add-on activated for this CeleYou.",
    fr: "Option CelePalm activée pour ce CeleYou.",
    zh: "已为此 CeleYou 开通 CelePalm。",
  },
  activationFailed: { en: "Activation failed.", fr: "L’activation a échoué.", zh: "开通失败。" },
  paymentStatus: {
    en: "Payment status: {status}",
    fr: "Statut du paiement : {status}",
    zh: "付款状态：{status}",
  },
  paymentUnknown: { en: "unknown", fr: "inconnu", zh: "未知" },
  matchingGatedReason: { en: "Biometric matching is gated.", fr: "La correspondance biométrique est bloquée.", zh: "生物特征匹配已关闭。" },
  consentAbsentReason: { en: "Consent is absent.", fr: "Le consentement est absent.", zh: "尚未同意。" },
  enrollmentRefused: {
    en: "{side} enrollment refused: {reason} Real enrollment did not happen. No palm was stored.",
    fr: "Enrôlement {side} refusé : {reason} L’enrôlement réel n’a pas eu lieu. Aucune paume n’a été stockée.",
    zh: "{side} 登记已拒绝：{reason} 真实登记未发生。未存储任何手掌。",
  },
  channelBlurb: {
    en: "Guests scan your palm at a Celeventic scanner. When recognition is live, they open your public CeleYou page — the same destination as your Smart QR and NFC tap.",
    fr: "Les invités scannent votre paume sur un scanner Celeventic. Lorsque la reconnaissance est active, ils ouvrent votre page CeleYou publique — même destination que votre Smart QR et votre NFC.",
    zh: "访客可在 Celeventic 扫描器上扫描您的手掌。识别上线后，他们会打开您的公开 CeleYou 页——与 Smart QR 和 NFC 轻触相同。",
  },
  honestMatchingNote: {
    en: "Palm capture and matching are not production-live yet. You can buy the add-on, bind a CeleYou card, and complete consent now. Enrollment templates stay refused until the matcher is configured.",
    fr: "La capture et la correspondance de paume ne sont pas encore en production. Vous pouvez acheter l’option, lier une carte CeleYou et donner votre consentement. Les modèles d’enrôlement restent refusés tant que le moteur n’est pas configuré.",
    zh: "手掌采集与匹配尚未在生产环境上线。您现在可以购买附加服务、绑定 CeleYou 名片并完成同意。在匹配器配置完成前，登记模板仍会被拒绝。",
  },
  compareQrTitle: { en: "Smart QR", fr: "Smart QR", zh: "Smart QR" },
  compareQrBody: {
    en: "Print or screen code. Guests scan → your public CeleYou.",
    fr: "Code imprimé ou à l’écran. Les invités scannent → votre CeleYou public.",
    zh: "打印或屏幕码。访客扫码 → 您的公开 CeleYou。",
  },
  compareNfcTitle: { en: "NFC tap", fr: "Toucher NFC", zh: "NFC 轻触" },
  compareNfcBody: {
    en: "Physical CeleYou card or tag. Guests tap → your public CeleYou.",
    fr: "Carte ou tag CeleYou physique. Les invités touchent → votre CeleYou public.",
    zh: "实体 CeleYou 卡或标签。访客轻触 → 您的公开 CeleYou。",
  },
  comparePalmTitle: { en: "CelePalm", fr: "CelePalm", zh: "CelePalm" },
  comparePalmBody: {
    en: "Premium add-on. Guests present a palm at a scanner → your public CeleYou when matching is live.",
    fr: "Option premium. Les invités présentent une paume → votre CeleYou public lorsque la reconnaissance est active.",
    zh: "高级附加服务。访客在扫描器出示手掌 → 识别上线后打开您的公开 CeleYou。",
  },
  channelLive: { en: "Live", fr: "Actif", zh: "已上线" },
  channelGated: { en: "Premium · matching gated", fr: "Premium · reconnaissance bloquée", zh: "高级 · 识别未开通" },
  qrHint: {
    en: "Ask the host to show their CeleYou Smart QR.",
    fr: "Demandez à l’hôte d’afficher son Smart QR CeleYou.",
    zh: "请主办方出示其 CeleYou Smart QR。",
  },
  nfcHint: {
    en: "Ask the host for an NFC tap with their CeleYou card.",
    fr: "Demandez à l’hôte un toucher NFC avec sa carte CeleYou.",
    zh: "请主办方用 CeleYou 卡进行 NFC 轻触。",
  },
  profileHint: {
    en: "Open the host’s public CeleYou link if they shared it.",
    fr: "Ouvrez le lien CeleYou public de l’hôte s’il l’a partagé.",
    zh: "如果主办方已分享，请打开其公开 CeleYou 链接。",
  },
  researchKicker: { en: "CelePalm · research preview", fr: "CelePalm · aperçu recherche", zh: "CelePalm · 研究预览" },
  researchTitle: { en: "Palm share scanner", fr: "Scanner de partage de paume", zh: "手掌分享扫描器" },
  researchLead: {
    en: "Guided camera only. Biometric matching and identity disclosure are not enabled. Prefer QR, NFC, or a profile link for sharing today.",
    fr: "Caméra guidée uniquement. La correspondance biométrique et la divulgation d’identité ne sont pas activées. Préférez le QR, le NFC ou un lien de profil.",
    zh: "仅为引导摄像头。生物特征匹配与身份披露未启用。请优先使用 QR、NFC 或资料链接。",
  },
  researchFlagOff: { en: "Feature flag off", fr: "Indicateur de fonction désactivé", zh: "功能开关已关闭" },
  researchFlagHint: {
    en: "Camera preview stays off unless a non-production environment enables the preview flag. Production remains disabled by default.",
    fr: "L’aperçu caméra reste désactivé sauf si un environnement hors production active l’indicateur. La production reste désactivée par défaut.",
    zh: "除非非生产环境打开预览开关，摄像头预览保持关闭。生产环境默认关闭。",
  },
  researchQrScan: { en: "Open universal scanner (QR)", fr: "Ouvrir le scanner universel (QR)", zh: "打开通用扫描器（QR）" },
  researchUniversal: { en: "← Universal Scan", fr: "← Scan universel", zh: "← 通用扫描" },
  researchHome: { en: "Home", fr: "Accueil", zh: "首页" },
  cameraHonest: {
    en: "Hand landmark detection and biometric matching are not enabled in this preview. No match is preferred to a wrong match.",
    fr: "La détection de points de la main et la correspondance biométrique ne sont pas activées dans cet aperçu. Aucune correspondance vaut mieux qu’une mauvaise correspondance.",
    zh: "此预览未启用手部关键点检测和生物特征匹配。未匹配优于错误匹配。",
  },
  cameraEnable: { en: "Enable camera", fr: "Activer la caméra", zh: "启用摄像头" },
  cameraRetry: { en: "Try camera again", fr: "Réessayer la caméra", zh: "重试摄像头" },
  cameraQuality: { en: "Capture quality check (no identity)", fr: "Contrôle qualité (sans identité)", zh: "采集质量检查（不识别身份）" },
  cameraSwitch: { en: "Switch camera ({facing})", fr: "Changer de caméra ({facing})", zh: "切换摄像头（{facing}）" },
  cameraCancel: { en: "Cancel", fr: "Annuler", zh: "取消" },
  adminTitle: { en: "CelePalm consent ledger", fr: "Registre de consentement CelePalm", zh: "CelePalm 同意台账" },
  adminLead: {
    en: "Consent timestamps only. Biometric templates are not stored and are not shown.",
    fr: "Horodatages de consentement uniquement. Les modèles biométriques ne sont ni stockés ni affichés.",
    zh: "仅显示同意时间戳。生物特征模板不会存储，也不会展示。",
  },
  adminLoadFail: {
    en: "Could not load CelePalm consent records.",
    fr: "Impossible de charger les enregistrements de consentement CelePalm.",
    zh: "无法加载 CelePalm 同意记录。",
  },
  adminMatching: { en: "Matching", fr: "Reconnaissance", zh: "识别" },
  adminReady: { en: "ready", fr: "prête", zh: "就绪" },
  adminGated: { en: "gated", fr: "bloquée", zh: "未开通" },
  adminPayments: { en: "payments", fr: "paiements", zh: "付款" },
  adminAuthorized: { en: "authorized", fr: "autorisés", zh: "已授权" },
  adminNotAuthorized: { en: "not authorized", fr: "non autorisés", zh: "未授权" },
  adminTemplates: { en: "templates stored", fr: "modèles stockés", zh: "已存储模板" },
  adminYes: { en: "yes", fr: "oui", zh: "是" },
  adminNo: { en: "no", fr: "non", zh: "否" },
  adminPolicy: { en: "policy", fr: "politique", zh: "政策" },
  adminUser: { en: "User", fr: "Utilisateur", zh: "用户" },
  adminAccepted: { en: "Accepted", fr: "Accepté", zh: "已接受" },
  adminWithdrawn: { en: "Withdrawn", fr: "Retiré", zh: "已撤回" },
  adminActive: { en: "Active", fr: "Actif", zh: "有效" },
  adminPrevious: { en: "Previous", fr: "Précédent", zh: "上一页" },
  adminNext: { en: "Next", fr: "Suivant", zh: "下一页" },
  adminDevices: { en: "Registered devices", fr: "Appareils enregistrés", zh: "已登记设备" },
  adminDevicesLead: {
    en: "Device status only. Public-key references are stored. Templates are not stored.",
    fr: "Statut des appareils uniquement. Les références de clé publique sont stockées. Les modèles ne sont pas stockés.",
    zh: "仅显示设备状态。存储公钥引用。不存储模板。",
  },
  adminDeviceLabel: { en: "Label", fr: "Libellé", zh: "名称" },
  adminHardware: { en: "Hardware", fr: "Matériel", zh: "硬件" },
  stateInitializing: { en: "Preparing camera…", fr: "Préparation de la caméra…", zh: "正在准备摄像头…" },
  statePermissionRequired: { en: "Allow camera access to continue.", fr: "Autorisez l’accès à la caméra pour continuer.", zh: "请允许摄像头访问以继续。" },
  statePermissionDenied: {
    en: "Camera permission denied. You can still use QR, NFC, or a profile link.",
    fr: "Permission caméra refusée. Vous pouvez encore utiliser le QR, le NFC ou un lien de profil.",
    zh: "摄像头权限被拒绝。您仍可使用 QR、NFC 或资料链接。",
  },
  stateCameraUnavailable: { en: "No camera is available on this device.", fr: "Aucune caméra n’est disponible sur cet appareil.", zh: "此设备没有可用摄像头。" },
  stateSearching: { en: "Show one palm inside the outline.", fr: "Montrez une paume dans le cadre.", zh: "请在轮廓内出示一只手掌。" },
  stateHandDetected: { en: "Hand detected — hold steady.", fr: "Main détectée — restez immobile.", zh: "已检测到手 — 请保持稳定。" },
  stateAdjust: { en: "Move closer or center your palm.", fr: "Rapprochez-vous ou centrez votre paume.", zh: "请靠近或将手掌居中。" },
  stateLight: { en: "Find better lighting.", fr: "Trouvez un meilleur éclairage.", zh: "请寻找更好的光线。" },
  stateBlur: { en: "Image too blurry — hold still.", fr: "Image trop floue — restez immobile.", zh: "图像过于模糊 — 请保持静止。" },
  stateReady: { en: "Ready when you are.", fr: "Prêt quand vous l’êtes.", zh: "准备好后即可。" },
  stateProcessing: { en: "Processing capture (no identity claim)…", fr: "Traitement de la capture (aucune identité)…", zh: "正在处理采集（不声明身份）…" },
  stateVerificationRequired: { en: "Verification required for this session.", fr: "Vérification requise pour cette session.", zh: "此会话需要验证。" },
  stateVerified: {
    en: "Preview quality check finished. Identity was not verified.",
    fr: "Contrôle qualité de l’aperçu terminé. L’identité n’a pas été vérifiée.",
    zh: "预览质量检查已完成。身份未被验证。",
  },
  stateNotVerified: { en: "Could not verify. No profile disclosed.", fr: "Vérification impossible. Aucun profil divulgué.", zh: "无法验证。未披露任何资料。" },
  stateExpired: { en: "This sharing session expired.", fr: "Cette session de partage a expiré.", zh: "此分享会话已过期。" },
  stateUnsupported: { en: "This device cannot run CelePalm camera preview.", fr: "Cet appareil ne peut pas lancer l’aperçu caméra CelePalm.", zh: "此设备无法运行 CelePalm 摄像头预览。" },
  stateCancelled: { en: "Cancelled.", fr: "Annulé.", zh: "已取消。" },
  httpsRequired: {
    en: "The camera needs a secure HTTPS connection.",
    fr: "La caméra nécessite une connexion HTTPS sécurisée.",
    zh: "摄像头需要安全的 HTTPS 连接。",
  },
  rgbNotVein: {
    en: "A phone RGB camera is not a palm-vein reader.",
    fr: "Une caméra RVB de téléphone n’est pas un lecteur de veines de paume.",
    zh: "手机 RGB 摄像头不是掌静脉读取器。",
  },
  defaultCameraApps: {
    en: "The phone’s default Camera app does not recognize CelePalm.",
    fr: "L’application Appareil photo par défaut du téléphone ne reconnaît pas CelePalm.",
    zh: "手机自带相机应用无法识别 CelePalm。",
  },
  retryLimit: {
    en: "Capture retries stopped. Use Smart QR or NFC instead.",
    fr: "Les nouvelles tentatives de capture sont arrêtées. Utilisez le Smart QR ou le NFC.",
    zh: "采集重试已停止。请改用 Smart QR 或 NFC。",
  },
  scannerModeQr: { en: "QR", fr: "QR", zh: "二维码" },
  scannerModeNfc: { en: "NFC", fr: "NFC", zh: "NFC" },
  scannerModePalm: { en: "CelePalm", fr: "CelePalm", zh: "CelePalm" },
  scannerNfcUnsupported: {
    en: "NFC reading is not available in this browser. Use QR or a public link.",
    fr: "La lecture NFC n’est pas disponible dans ce navigateur. Utilisez le QR ou un lien public.",
    zh: "此浏览器无法读取 NFC。请使用二维码或公开链接。",
  },
  scannerNfcHold: {
    en: "Hold a CeleYou NFC card near this phone.",
    fr: "Approchez une carte NFC CeleYou de ce téléphone.",
    zh: "请将 CeleYou NFC 卡靠近此手机。",
  },
  scannerPipelineHonest: {
    en: "Capture, recognition, authorization, and payment stay separate. A palm scan cannot skip those checks.",
    fr: "La capture, la reconnaissance, l’autorisation et le paiement restent séparés. Un scan de paume ne peut pas contourner ces contrôles.",
    zh: "采集、识别、授权和付款保持分离。手掌扫描不能跳过这些检查。",
  },
  publicDiscoveryPref: {
    en: "Allow public CeleYou discovery after a future approved palm match",
    fr: "Autoriser la découverte publique CeleYou après une future correspondance de paume approuvée",
    zh: "在未来获批的手掌匹配后允许公开发现 CeleYou",
  },
  paymentRecipientPref: {
    en: "Allow payment recipient discovery after a future approved palm match",
    fr: "Autoriser la découverte du destinataire de paiement après une future correspondance de paume approuvée",
    zh: "在未来获批的手掌匹配后允许发现付款收款人",
  },
  leftPalmStatus: { en: "Left palm", fr: "Paume gauche", zh: "左手掌" },
  rightPalmStatus: { en: "Right palm", fr: "Paume droite", zh: "右手掌" },
  suspendPalm: { en: "Suspend CelePalm", fr: "Suspendre CelePalm", zh: "暂停 CelePalm" },
  resumePalm: { en: "Resume CelePalm", fr: "Reprendre CelePalm", zh: "恢复 CelePalm" },
  revokePalm: { en: "Revoke and delete CelePalm records", fr: "Révoquer et supprimer les enregistrements CelePalm", zh: "撤销并删除 CelePalm 记录" },
  stepUpPassword: { en: "Account password", fr: "Mot de passe du compte", zh: "账户密码" },
  stepUpHint: {
    en: "Confirm your password before a palm enrollment attempt. Matching still stays off.",
    fr: "Confirmez votre mot de passe avant une tentative d’enrôlement de paume. La reconnaissance reste désactivée.",
    zh: "在尝试登记手掌前请确认密码。识别仍保持关闭。",
  },
  payScanPalm: { en: "Scan Palm", fr: "Scanner la paume", zh: "扫描手掌" },
  payScanPalmHonest: {
    en: "Palm recognition is not live. Identify the recipient with a handle, phone, or Receive QR. A palm scan cannot debit an account.",
    fr: "La reconnaissance de paume n’est pas active. Identifiez le destinataire avec un identifiant, un téléphone ou un QR de réception. Un scan de paume ne peut pas débiter un compte.",
    zh: "手掌识别尚未上线。请使用账号、电话或收款二维码识别收款人。手掌扫描不能扣款。",
  },
  merchantScanHonest: {
    en: "A merchant palm scan cannot debit a customer. The customer must authorize with PIN or passkey.",
    fr: "Un scan de paume marchand ne peut pas débiter un client. Le client doit autoriser avec un PIN ou une clé d’accès.",
    zh: "商户手掌扫描不能扣除客户款项。客户必须使用 PIN 或通行密钥授权。",
  },
  terminalAuthDisabled: {
    en: "Biometric payment authorization on dedicated terminals is disabled.",
    fr: "L’autorisation de paiement biométrique sur les terminaux dédiés est désactivée.",
    zh: "专用终端上的生物特征付款授权已禁用。",
  },
  oneToNOff: {
    en: "Public one-to-many palm search is off.",
    fr: "La recherche de paume publique un-à-plusieurs est désactivée.",
    zh: "公开的一对多手掌搜索已关闭。",
  },
  adminProviders: { en: "Provider health", fr: "Santé des fournisseurs", zh: "提供方健康状态" },
  adminFlags: { en: "Feature flags", fr: "Indicateurs de fonction", zh: "功能开关" },
  adminStats: { en: "Enrollment stats", fr: "Statistiques d’enrôlement", zh: "登记统计" },
  adminRetention: { en: "Retention", fr: "Conservation", zh: "保留" },
  statusNotEnrolled: { en: "Not enrolled", fr: "Non enrôlé", zh: "未登记" },
  statusBlocked: { en: "Blocked — matcher not configured", fr: "Bloqué — moteur non configuré", zh: "已阻止 — 匹配器未配置" },
  statusEnrolledCameraLow: {
    en: "Enrolled (camera · low assurance)",
    fr: "Enrôlé (caméra · faible assurance)",
    zh: "已登记（摄像头 · 低保障）",
  },
  statusRevoked: { en: "Revoked", fr: "Révoqué", zh: "已撤销" },
  wizardIntroTitle: {
    en: "CelePalm enrollment",
    fr: "Enrôlement CelePalm",
    zh: "CelePalm 登记",
  },
  wizardIntroBody: {
    en: "We guide your camera for a quality check, store encrypted capture descriptors only (never raw photos), and label assurance honestly. This is not palm-vein and cannot authorize payments.",
    fr: "Nous guidons la caméra pour un contrôle qualité, stockons uniquement des descripteurs chiffrés (jamais de photos brutes) et indiquons l’assurance clairement. Ce n’est pas de la veine de paume et cela n’autorise pas les paiements.",
    zh: "我们会引导摄像头做质量检查，仅存储加密的采集描述符（从不保存原始照片），并如实标注保障级别。这不是掌静脉，不能授权付款。",
  },
  wizardStepConsent: { en: "Consent", fr: "Consentement", zh: "同意" },
  wizardStepCapture: { en: "Capture", fr: "Capture", zh: "采集" },
  wizardStepComplete: { en: "Complete", fr: "Terminé", zh: "完成" },
  wizardStartCapture: { en: "Open guided capture", fr: "Ouvrir la capture guidée", zh: "打开引导采集" },
  wizardAutoCaptureSoon: {
    en: "Hold steady — auto-capture when quality is good.",
    fr: "Restez immobile — capture auto quand la qualité est bonne.",
    zh: "保持稳定——质量达标后自动采集。",
  },
  wizardSubmitEnroll: { en: "Save encrypted enrollment", fr: "Enregistrer l’enrôlement chiffré", zh: "保存加密登记" },
  wizardSampleProgress: {
    en: "Sample {current} of {total}",
    fr: "Échantillon {current} sur {total}",
    zh: "样本 {current} / {total}",
  },
  cameraEnrollDisabled: {
    en: "Camera credential storage is disabled on this environment.",
    fr: "Le stockage des identifiants caméra est désactivé sur cet environnement.",
    zh: "此环境未启用摄像头凭证存储。",
  },
  cameraEnrollSuccess: {
    en: "Enrollment saved with low-assurance camera descriptors.",
    fr: "Enrôlement enregistré avec descripteurs caméra à faible assurance.",
    zh: "已保存低保障摄像头描述符登记。",
  },
  cameraEnrollSuccessNote: {
    en: "Visible-palm descriptors are encrypted and are not payment authority. Use PIN or passkey for CelePay step-up.",
    fr: "Les descripteurs de paume visible sont chiffrés et ne constituent pas une autorité de paiement. Utilisez le PIN ou une clé d’accès pour l’étape CelePay.",
    zh: "可见手掌描述符已加密，不是付款授权。CelePay 加强验证请用 PIN 或通行密钥。",
  },
  enrollImmersiveHint: {
    en: "Premium guided capture uses your camera with real quality feedback. Assurance stays labeled low until hardware palm-vein is approved.",
    fr: "La capture guidée premium utilise votre caméra avec un retour qualité réel. L’assurance reste « faible » tant qu’un lecteur veineux n’est pas approuvé.",
    zh: "高级引导采集使用摄像头并提供真实质量反馈。在掌静脉硬件获批前，保障级别保持为低。",
  },
  manageTitle: { en: "Manage palms", fr: "Gérer les paumes", zh: "管理手掌" },
  manageHint: {
    en: "Primary and alternative palms, permissions, and security activity. NFC and QR stay separate from biometrics.",
    fr: "Paume principale et alternative, permissions et activité de sécurité. NFC et QR restent séparés des biométries.",
    zh: "主用与备用手掌、权限与安全活动。NFC 与 QR 与生物特征分开。",
  },
  primaryPalm: { en: "Primary palm", fr: "Paume principale", zh: "主用手掌" },
  alternativePalm: { en: "Alternative palm", fr: "Paume alternative", zh: "备用手掌" },
  permAccountVerify: {
    en: "Allow account verification (not public profile)",
    fr: "Autoriser la vérification du compte (pas le profil public)",
    zh: "允许账户验证（非公开资料）",
  },
  permEventAdmission: {
    en: "Allow event admission intent on registered terminals",
    fr: "Autoriser l’admission événement sur terminaux enregistrés",
    zh: "允许在已注册终端上进行活动入场意向",
  },
  securityActivity: { en: "Security activity", fr: "Activité de sécurité", zh: "安全活动" },
  recoveryFallback: {
    en: "Fallback: Smart QR, NFC, PIN, or passkey · recovery in Security Centre",
    fr: "Repli : Smart QR, NFC, PIN ou clé d’accès · récupération dans le Centre de sécurité",
    zh: "备用：Smart QR、NFC、PIN 或通行密钥 · 在安全中心恢复",
  },
  revokeSide: { en: "Revoke side", fr: "Révoquer ce côté", zh: "撤销该侧" },
  disableSide: { en: "Disable side", fr: "Désactiver ce côté", zh: "禁用该侧" },
  enableSide: { en: "Enable side", fr: "Réactiver ce côté", zh: "启用该侧" },
  replacePalm: { en: "Replace (wizard)", fr: "Remplacer (assistant)", zh: "更换（向导）" },
  revokeNeedsStepUp: {
    en: "Revoke requires your password or CelePay PIN in the step-up field above.",
    fr: "La révocation exige votre mot de passe ou PIN CelePay dans le champ ci-dessus.",
    zh: "撤销需要在上方加强验证字段中输入密码或 CelePay PIN。",
  },
  adminTerminals: { en: "Terminals", fr: "Terminaux", zh: "终端" },
  adminPaymentAuthFlag: {
    en: "Payment-auth permission (server-enforced off)",
    fr: "Permission paiement (refusée côté serveur)",
    zh: "付款授权权限（服务端强制关闭）",
  },
} as const satisfies Record<string, Record<AppLocale, string>>;

export type CelePalmCopyKey = keyof typeof COPY;

function resolveLocale(locale: string | null | undefined): AppLocale {
  if (!locale) return "en";
  const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isAppLocale(base) ? base : "en";
}

function fill(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    params[key] === undefined ? `{${key}}` : String(params[key])
  );
}

export function celepalmCopy(
  key: CelePalmCopyKey,
  locale?: string | null,
  params?: Record<string, string | number>
): string {
  return fill(COPY[key][resolveLocale(locale)], params);
}

export const CELEPALM_COPY_KEYS = Object.keys(COPY) as CelePalmCopyKey[];

export function celepalmLocaleFromAcceptLanguage(header: string | null | undefined): AppLocale {
  const first = header?.split(",")[0]?.trim() ?? "";
  return resolveLocale(first);
}

const CAMERA_STATE_KEYS = {
  INITIALIZING: "stateInitializing",
  PERMISSION_REQUIRED: "statePermissionRequired",
  PERMISSION_DENIED: "statePermissionDenied",
  CAMERA_UNAVAILABLE: "stateCameraUnavailable",
  SEARCHING_FOR_HAND: "stateSearching",
  HAND_DETECTED: "stateHandDetected",
  ADJUST_POSITION: "stateAdjust",
  INSUFFICIENT_LIGHT: "stateLight",
  CAPTURE_QUALITY_LOW: "stateBlur",
  READY_FOR_CAPTURE: "stateReady",
  PROCESSING: "stateProcessing",
  VERIFICATION_REQUIRED: "stateVerificationRequired",
  VERIFIED: "stateVerified",
  NOT_VERIFIED: "stateNotVerified",
  SESSION_EXPIRED: "stateExpired",
  UNSUPPORTED_DEVICE: "stateUnsupported",
  CANCELLED: "stateCancelled",
} as const;

export function celepalmCameraStateCopy(
  state: keyof typeof CAMERA_STATE_KEYS,
  locale?: string | null
): string {
  return celepalmCopy(CAMERA_STATE_KEYS[state], locale);
}
