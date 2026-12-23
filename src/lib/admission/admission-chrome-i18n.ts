type Translate = (key: string, params?: Record<string, string | number>) => string;

const EXACT: Record<string, string> = {
  "This pass belongs to a different celebration. Ask for a pass issued for this gate.":
    "qr_admission.msg_wrong_event",
  "Manual admission codes are turned off for this event. Please scan the QR.":
    "qr_admission.msg_manual_off",
  "Offline admission is disabled for this event.": "qr_admission.msg_offline_off",
  "This device's offline guest list has expired. Reconnect to refresh before admitting.":
    "qr_admission.msg_offline_stale",
  "This pass was revoked and cannot be used for entry.": "qr_admission.msg_revoked",
  "This is an old copy of the pass. The guest was sent a replacement, ask for the latest one.":
    "qr_admission.msg_reissued",
  "This pass has expired.": "qr_admission.msg_expired",
  "This pass is flagged for organiser review. Please direct the guest to the host desk.":
    "qr_admission.msg_review",
  "Re-entry allowed. Welcome back.": "qr_admission.msg_reentry",
  "The re-entry window for this pass has closed. Please check with the host desk.":
    "qr_admission.msg_reentry_closed",
  "This party is already inside. Entry allowed by event policy.": "qr_admission.msg_already_policy",
  "This party has already been admitted. Nothing was counted again.": "qr_admission.msg_already_warn",
  "Already admitted. This pass cannot be used again.": "qr_admission.msg_already_block",
  "No pass matches that code for this event. Check the digits and try again.":
    "qr_admission.msg_not_found_code",
  "No Celeventic entry pass matches this QR.": "qr_admission.msg_not_found_qr",
  "No pass in the offline list matches this. Try again online.": "qr_admission.epg_offline_miss",
  "Team capacity reached.": "qr_admission.epg_team_full",
  "That QR isn't a Celeventic entry pass.": "qr_admission.epg_not_pass",
  "That QR isn't a Celeventic entry pass. Ask for the admission QR or 4/6-digit gate code.":
    "qr_admission.epg_not_pass_ask",
  "Admission codes are 4 or 6 digits.": "qr_admission.epg_code_len",
  "Admission failed": "qr_admission.epg_admit_fail",
  "Network problem. Switch on offline mode to keep admitting.": "qr_admission.epg_network",
  "Offline download failed": "qr_admission.epg_download_fail",
  "Sync failed": "qr_admission.epg_sync_fail",
  "Nothing to sync.": "qr_admission.epg_sync_none",
  "No offline guest list on this device. Download it while you have signal.": "qr_admission.epg_no_list",
};

export function localizeAdmissionChromeMessage(message: string, t: Translate): string {
  const exact = EXACT[message];
  if (exact) return t(exact);

  const notYet = message.match(
    /^This Celeventic pass is valid, but entry has not opened yet\. Gate opens (.+)\.$/
  );
  if (notYet) return t("qr_admission.msg_not_yet_valid", { opensAt: notYet[1] });

  const inviteOpen = message.match(
    /^This invitation admits (\d+)\. (\d+) places? (?:is|are) still open, how many are arriving now\?$/
  );
  if (inviteOpen) {
    const remaining = Number(inviteOpen[2]);
    return remaining === 1
      ? t("qr_admission.msg_invite_open_one", { allowance: inviteOpen[1] })
      : t("qr_admission.msg_invite_open", { allowance: inviteOpen[1], remaining });
  }

  const allowanceLeft = message.match(
    /^This pass admits (\d+) guests? and (\d+) places? remains?\. Admit fewer, or send the extra guests to the host desk\.$/
  );
  if (allowanceLeft) {
    return t("qr_admission.msg_allowance_left", {
      allowance: allowanceLeft[1],
      remaining: allowanceLeft[2],
    });
  }

  const admittedWelcome = message.match(/^Admitted, (\d+) of (\d+) guests?\. Welcome!$/);
  if (admittedWelcome) {
    return t("qr_admission.msg_admitted_welcome", {
      requested: admittedWelcome[1],
      allowance: admittedWelcome[2],
    });
  }

  const admittedLeft = message.match(/^Admitted (\d+) of (\d+)\. (\d+) still to arrive\.$/);
  if (admittedLeft) {
    return t("qr_admission.msg_admitted_left", {
      requested: admittedLeft[1],
      allowance: admittedLeft[2],
      left: admittedLeft[3],
    });
  }

  const selectQty = message.match(/^(.+): (\d+) of (\d+) admitted\. Select quantity\.$/);
  if (selectQty) {
    return t("qr_admission.epg_select_qty", {
      title: selectQty[1],
      admitted: selectQty[2],
      capacity: selectQty[3],
    });
  }

  const readyAdmit = message.match(/^Ready to admit for (.+)\. (\d+) remaining\.$/);
  if (readyAdmit) {
    return t("qr_admission.epg_ready_admit", { title: readyAdmit[1], remaining: readyAdmit[2] });
  }

  const vendorAdmitted = message.match(
    /^Admitted (\d+)\. (\d+) of (\d+) in\. Queued for sync\.$/
  );
  if (vendorAdmitted) {
    return t("qr_admission.epg_vendor_admitted", {
      qty: vendorAdmitted[1],
      resulting: vendorAdmitted[2],
      capacity: vendorAdmitted[3],
    });
  }

  const alreadyInside = message.match(/^(.+) is already inside \((\d+) of (\d+)\)\.$/);
  if (alreadyInside) {
    return t("qr_admission.epg_already_inside", {
      name: alreadyInside[1],
      admitted: alreadyInside[2],
      party: alreadyInside[3],
    });
  }

  const qtyPrompt = message.match(
    /^This invitation admits (\d+)\. (\d+) places are still open, how many are arriving now\?$/
  );
  if (qtyPrompt) {
    return t("qr_admission.epg_qty_prompt", { party: qtyPrompt[1], remaining: qtyPrompt[2] });
  }

  const allowanceRemain = message.match(/^Only (\d+) of (\d+) places remain on this pass\.$/);
  if (allowanceRemain) {
    return t("qr_admission.epg_allowance_remain", {
      remaining: allowanceRemain[1],
      party: allowanceRemain[2],
    });
  }

  const admittedFull = message.match(/^Admitted (\d+) of (\d+)\. Queued for sync\.$/);
  if (admittedFull) {
    return t("qr_admission.epg_admitted_full", {
      requested: admittedFull[1],
      party: admittedFull[2],
    });
  }

  const admittedPartial = message.match(
    /^Admitted (\d+) of (\d+)\. (\d+) still to arrive\. Queued for sync\.$/
  );
  if (admittedPartial) {
    return t("qr_admission.epg_admitted_partial", {
      requested: admittedPartial[1],
      party: admittedPartial[2],
      left: admittedPartial[3],
    });
  }

  const listReady = message.match(
    /^Offline list ready, (\d+) passes and (\d+) vendor access cards cached\.$/
  );
  if (listReady) {
    return t("qr_admission.epg_list_ready", { passes: listReady[1], vendors: listReady[2] });
  }

  const synced = message.match(
    /^Synced (\d+) · (\d+) need review · (\d+) already recorded$/
  );
  if (synced) {
    return t("qr_admission.epg_synced", {
      applied: synced[1],
      conflicts: synced[2],
      duplicates: synced[3],
    });
  }

  return message;
}

export function admissionChromeI18nKeys(): string[] {
  return [
    ...Object.values(EXACT),
    "qr_admission.msg_not_yet_valid",
    "qr_admission.msg_invite_open",
    "qr_admission.msg_invite_open_one",
    "qr_admission.msg_allowance_left",
    "qr_admission.msg_admitted_welcome",
    "qr_admission.msg_admitted_left",
    "qr_admission.epg_select_qty",
    "qr_admission.epg_ready_admit",
    "qr_admission.epg_vendor_admitted",
    "qr_admission.epg_already_inside",
    "qr_admission.epg_qty_prompt",
    "qr_admission.epg_allowance_remain",
    "qr_admission.epg_admitted_full",
    "qr_admission.epg_admitted_partial",
    "qr_admission.epg_list_ready",
    "qr_admission.epg_synced",
  ];
}
