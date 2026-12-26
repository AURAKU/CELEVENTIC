/**
 * Camera visible-palm descriptor matcher — convenience only, never payment authority.
 */

import { histogramDistance, type VisiblePalmDescriptor } from "@/lib/celepalm/camera-descriptor";
import {
  getCelePalmCameraCredentialStore,
  listActiveCameraCredentialsForUser,
  readCredentialDescriptors,
} from "@/lib/celepalm/camera-credential-store";
import { CAMERA_CREDENTIAL_ASSURANCE } from "@/lib/celepalm/camera-credentials";

const MATCH_THRESHOLD = 0.35;

export type CameraMatcherResult =
  | { matched: true; assurance: typeof CAMERA_CREDENTIAL_ASSURANCE; authorizesPayments: false }
  | { matched: false; reason: string; authorizesPayments: false };

export function matchVisiblePalmDescriptor(input: {
  userId: string;
  probe: VisiblePalmDescriptor;
}): CameraMatcherResult {
  const store = getCelePalmCameraCredentialStore();
  const creds = listActiveCameraCredentialsForUser(store, input.userId).filter(
    (c) => c.palmSide === input.probe.palmSide
  );
  if (!creds.length) return { matched: false, reason: "NO_ENROLLED_CREDENTIAL", authorizesPayments: false };
  let best = Number.POSITIVE_INFINITY;
  for (const cred of creds) {
    const { samples } = readCredentialDescriptors(cred);
    for (const sample of samples) {
      best = Math.min(best, histogramDistance(sample.histogram, input.probe.histogram));
    }
  }
  if (best <= MATCH_THRESHOLD) {
    return {
      matched: true,
      assurance: CAMERA_CREDENTIAL_ASSURANCE,
      authorizesPayments: false,
    };
  }
  return { matched: false, reason: "DESCRIPTOR_MISMATCH", authorizesPayments: false };
}