export interface ProviderTestProbe {
  ok: boolean;
  message: string;
  restoreOnFailure?: boolean;
}

/**
 * Runtime disable is authoritative. Admins may still probe stored keys, but a
 * successful probe must not be reported as operational while the provider is off.
 */
export function finalizeProviderTestResult(
  enabled: boolean,
  provider: string,
  probe: ProviderTestProbe
): ProviderTestProbe {
  if (enabled) return probe;
  const probeNote = probe.ok
    ? `Stored credentials responded (${probe.message}), but runtime will not use ${provider} until it is enabled.`
    : `Provider is disabled. ${probe.message}`;
  return {
    ok: false,
    restoreOnFailure: false,
    message: probe.ok
      ? `${provider} is disabled. ${probeNote}`
      : probeNote,
  };
}
