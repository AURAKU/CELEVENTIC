# Object storage and offsite backups

**Phase:** GUARDIAN-18. Supersedes the AWS-only emphasis of GUARDIAN-09.  
**Uploads performed:** none. **Paid buckets created:** none.

Candidates to evaluate, each capability **UNVERIFIED** until an owner-attached provider document or a synthetic API test says otherwise:

Hetzner Object Storage, AWS S3, Cloudflare R2, Backblaze B2, and any other S3-compatible API.

Check, per provider, and do not assume parity with AWS S3: API, encryption, versioning, object lock, lifecycle, multipart upload, access policy, credential scope, residency, restore speed, storage price, request price, retrieval price, egress price.

## Rules already implemented in code

`classifyBackupDestination` in `src/lib/infrastructure-guardian/manifest.ts`:

- An application build is never disaster-recovery protection.
- A same-server copy is `LOCAL_COPY`.
- A second host at the same provider is not independent disaster recovery.
- An independent provider counts only after client-side encryption and a restore that was actually verified from that copy.

Primary customer media and the disaster-recovery copy are different destinations. Recovery keys are stored outside the server being backed up. A 3-2-1 layout is the target: three copies, two kinds of media, one offsite. It is not met today.

Customer media on Hostinger under `public/uploads` is outside the SQLite file. A database snapshot does not restore those files.

The S3-compatible adapter reports `NOT_CONFIGURED`.
