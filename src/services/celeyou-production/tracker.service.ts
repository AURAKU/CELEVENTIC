import { prisma } from "@/lib/prisma";
import { ProductionHubError } from "@/lib/celeyou-production/errors";
import { recordProductionAuditEvent } from "./audit.service";

export async function provisionTrackerForPhysicalCard(input: {
  physicalCardId: string;
  trackerManufacturer: string;
  trackerModel: string;
  ecosystem: "APPLE_FIND_MY" | "GOOGLE_FIND_HUB" | "PROPRIETARY" | "DUAL_VERIFIED";
  certificationEvidence?: string | null;
  hardwareSerial?: string | null;
  batterySpec?: string | null;
  chargingMethod?: string | null;
  setupInstructions?: string | null;
  nfcIndependentConfirmed: boolean;
  actorUserId: string;
}) {
  if (!input.nfcIndependentConfirmed) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "BLE tracker provisioning must remain strictly independent from NFC URL encoding."
    );
  }

  if (input.ecosystem === "DUAL_VERIFIED" && !input.certificationEvidence?.trim()) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "Dual Apple Find My + Google Find Hub support cannot be claimed without recorded manufacturer certification evidence."
    );
  }

  const card = await prisma.physicalCard.findUnique({
    where: { id: input.physicalCardId },
    include: { sku: true },
  });
  if (!card) {
    throw new ProductionHubError("DESTINATION_UNAVAILABLE", "Physical card not found.");
  }
  if (card.sku && !card.sku.trackerCapable) {
    throw new ProductionHubError(
      "CARD_UNSUPPORTED",
      `SKU ${card.sku.skuCode} is a standard NFC product without tracker hardware.`
    );
  }

  const record = await prisma.trackerProvisioningRecord.upsert({
    where: { physicalCardId: card.id },
    create: {
      physicalCardId: card.id,
      trackerManufacturer: input.trackerManufacturer.trim(),
      trackerModel: input.trackerModel.trim(),
      ecosystem: input.ecosystem,
      certificationEvidence: input.certificationEvidence?.trim() || null,
      hardwareSerial: input.hardwareSerial?.trim() || null,
      batterySpec: input.batterySpec?.trim() || null,
      chargingMethod: input.chargingMethod?.trim() || null,
      activationStatus: "READY_FOR_CUSTOMER",
      setupInstructions: input.setupInstructions?.trim() || null,
      nfcIndependentConfirmed: true,
      verifiedByUserId: input.actorUserId,
    },
    update: {
      trackerManufacturer: input.trackerManufacturer.trim(),
      trackerModel: input.trackerModel.trim(),
      ecosystem: input.ecosystem,
      certificationEvidence: input.certificationEvidence?.trim() || null,
      hardwareSerial: input.hardwareSerial?.trim() || null,
      batterySpec: input.batterySpec?.trim() || null,
      chargingMethod: input.chargingMethod?.trim() || null,
      setupInstructions: input.setupInstructions?.trim() || null,
      nfcIndependentConfirmed: true,
      verifiedByUserId: input.actorUserId,
    },
  });

  await recordProductionAuditEvent({
    operatorUserId: input.actorUserId,
    physicalCardId: card.id,
    operationType: "TRACKER_PROVISIONED",
    resultingState: input.ecosystem,
    summary: `Recorded optional tracker hardware (${input.trackerManufacturer} ${input.trackerModel} / ${input.ecosystem}) independently of NFC.`,
  });

  return record;
}
