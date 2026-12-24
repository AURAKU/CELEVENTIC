/**
 * CelePalm hardware adapter boundary.
 * Synthetic fixtures only until approved palm-vein hardware arrives.
 * Adapters never store templates and never authorize payments.
 */

import { getCelePalmProvider } from "@/lib/celepalm/provider";
import {
  CELEPALM_SIMULATOR_PRODUCTION_REFUSAL,
  isCelePalmSimulatorAllowed,
} from "@/lib/celepalm/simulator-guard";

export type CelePalmHardwareCapture = {
  deviceSerial: string;
  publicKeyRef: string;
  nearInfrared: boolean;
  presentationAttackSuspected: boolean;
};

export type CelePalmHardwareAdapterResult = {
  accepted: false;
  matched: false;
  live: false;
  templateWritten: false;
  authorizesPayments: false;
  reason: string;
  hardware: "synthetic" | "unconfigured";
};

export type CelePalmHardwareAdapter = {
  id: string;
  kind: "synthetic" | "unconfigured";
  capture(input: CelePalmHardwareCapture): Promise<CelePalmHardwareAdapterResult>;
};

function refuse(
  hardware: "synthetic" | "unconfigured",
  reason: string
): CelePalmHardwareAdapterResult {
  return {
    accepted: false,
    matched: false,
    live: false,
    templateWritten: false,
    authorizesPayments: false,
    reason,
    hardware,
  };
}

export function createSyntheticCelePalmAdapter(): CelePalmHardwareAdapter {
  return {
    id: "synthetic-fixture",
    kind: "synthetic",
    async capture(input) {
      if (!input.deviceSerial.trim() || !input.publicKeyRef.trim()) {
        return refuse("synthetic", "Synthetic fixture is missing a device identity.");
      }
      if (!input.nearInfrared) {
        return refuse("synthetic", "CelePalm requires near-infrared palm-vein capture.");
      }
      if (input.presentationAttackSuspected) {
        return refuse("synthetic", "Presentation-attack fixture was refused.");
      }
      const provider = getCelePalmProvider();
      const match = await provider.match(input.publicKeyRef);
      return refuse(
        "synthetic",
        match.reason || "Synthetic adapter refuses matching until approved hardware and SDK are configured."
      );
    },
  };
}

export function createUnconfiguredCelePalmAdapter(): CelePalmHardwareAdapter {
  return {
    id: "unconfigured",
    kind: "unconfigured",
    async capture() {
      return refuse("unconfigured", CELEPALM_SIMULATOR_PRODUCTION_REFUSAL);
    },
  };
}

export function getCelePalmHardwareAdapter(
  env: { NODE_ENV?: string; CELEPALM_SIMULATOR?: string } = process.env
): CelePalmHardwareAdapter {
  if (!isCelePalmSimulatorAllowed(env)) {
    return createUnconfiguredCelePalmAdapter();
  }
  return createSyntheticCelePalmAdapter();
}
