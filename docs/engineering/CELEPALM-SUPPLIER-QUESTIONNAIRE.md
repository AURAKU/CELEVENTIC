# CelePalm supplier-facing technical questionnaire

Status: procurement questionnaire only. No purchase is authorized. Genuine matching stays off.

Suppliers must answer in writing. Marketing claims without SDK, liveness, and template-handling evidence are insufficient.

## 1. Imaging

1. Does the device capture palm-vein patterns rather than a colour photograph of a hand?
2. Does it use near-infrared illumination and a NIR sensor? Provide wavelength and sensor specification.
3. Can it reject a printed photograph, a phone screen, and a silicone spoof? Provide the presentation-attack detection method and any independent test report.
4. Is a colour preview used only as an alignment aid?

## 2. SDK and matching

5. Provide SDK documentation, version, and licence terms.
6. Which operating systems are supported for capture and for server-side verification?
7. Does the SDK return match / no-match and a separate liveness result?
8. What are false-accept and false-reject rates, and on which dataset?
9. Can matching run on-device, on a customer server, or only in vendor cloud?

## 3. Identity, credentials, and privacy

10. How is the device uniquely identified and authenticated to Celeventic?
11. Where are biometric templates stored? Confirm that Celeventic can store only credential references.
12. How are templates encrypted at rest and in transit?
13. Can a lost device be revoked without deleting the person's Celeventic account?
14. What offline capability exists if the venue network is unavailable?
15. Provide the privacy architecture, retention, deletion, and subprocessors.

## 4. Commercial and operations

16. What commercial licence is required for a multi-tenant events platform?
17. How are firmware and SDK security updates delivered and signed?
18. What technical support hours, severity levels, and replacement process apply?
19. Are sample devices available for isolated two-device acceptance before any customer collection?
20. Provide a written statement that smartphone RGB cameras are not equivalent to this reader.

Celeventic will not collect customer palms, enable matching, or authorize wallet debit from a palm scan until hardware, SDK, privacy, and founder approval are complete.
