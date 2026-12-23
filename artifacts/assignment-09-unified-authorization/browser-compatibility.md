# Browser and desktop authenticator notes

WebAuthn source uses SimpleWebAuthn browser 14.2.0 and server 14.2.1.

Capability detection:

- Login and security centre show passkey controls only when `browserSupportsWebAuthn()` is true.
- Platform authenticator availability is reported separately from hardware keys.
- Unsupported browsers keep password and PIN.

Supported when the browser and OS provide them:

- Windows Hello
- macOS platform authenticators
- Compatible Linux browser authenticators
- External FIDO2 / CTAP2 security keys
- Cross-device hybrid authentication when the platform offers it

HEAD preview BUILD `je9djNHTy7CCdxEHKfR0Q` does not include these routes (`POST /api/v2/security/webauthn/login/options` returned 404). Memory gate refused a new preview build.

No physical browser run was possible on iPhone, Android, Mac, Windows, or a security key from this host.
