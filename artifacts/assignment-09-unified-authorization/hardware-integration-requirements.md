# CelePalm hardware integration requirements

Status: procurement only. No purchase is authorized.

Commercial matching stays off until approved hardware, SDK, privacy review, and founder authorization.

## Candidate vendors

- Fujitsu PalmSecure
- Armatura palm / multimodal terminals
- ZKTeco palm terminals
- Other ISO/IEC 19794 or vendor-certified palm-vein OEMs

Each quote must name the exact model, SDK, supported OS, USB or network interface, device authentication, palm-vein capability, presentation-attack detection, matching performance, licence, firmware, template architecture, retention/deletion, 1:1 and 1:N capability, development kit, and support.

## Integration shape

Do not assume browser WebUSB or WebHID can drive proprietary palm hardware on iOS, Android, or desktop.

Possible integration shapes, to be chosen after vendor answers:

- Native terminal application
- Android terminal SDK
- Linux SDK
- Local device bridge
- Network-connected terminal service

First physical acceptance is 1:1 verification. 1:N identification remains separately gated.

Existing questionnaire: `docs/engineering/CELEPALM-SUPPLIER-QUESTIONNAIRE.md`  
Existing specification: `docs/engineering/CELEPALM-HARDWARE-PROCUREMENT.md`
