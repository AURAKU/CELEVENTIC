# Hostinger to Hetzner migration runbook

**Phase:** GUARDIAN-21. Supersedes an immediate Hostinger-to-AWS cutover.  
**Steps executed:** none. Step 1 is in progress only as local engineering of the deploy scripts, and those scripts are not on the server.

The sequence is the owner's 19 steps. This numbering is the migration sequence. It is not sections 1–19 of the original directive.

1. Protect the existing Hostinger production environment.
2. Verify independent backups and recovery procedures.
3. Establish Hetzner development infrastructure.
4. Establish secure remote development.
5. Complete ecosystem implementation and acceptance.
6. Rehearse SQLite-to-PostgreSQL migration.
7. Establish isolated staging.
8. Rehearse customer media migration.
9. Verify database and application compatibility.
10. Establish production infrastructure.
11. Perform controlled migration rehearsals.
12. Establish transaction reconciliation procedures.
13. Prepare final migration and write-quiescence strategy.
14. Obtain explicit owner approval.
15. Execute controlled production migration.
16. Verify application and customer-facing functionality.
17. Monitor production stability.
18. Preserve Hostinger as a temporary recovery environment under an approved rollback strategy.
19. Decommission legacy infrastructure only after explicit approval.

## Preservation

Customer accounts, password hashes, public profile URLs, invitation links, ticket identifiers, QR codes, NFC identifiers, customer media, payments, wallet and ledger rows, subscriptions, vendor records, SEO, domains, and privacy controls stay compatible. Two writable production databases must not diverge. Transactions that arrive after cutover need a written reconciliation procedure before step 15. That procedure is not written as an executable yet.

Zero downtime and zero data loss are not promised.

## Rollback after cutover

Hostinger remains available until step 19 is separately approved. Rolling back the application build is allowed by the patched deploy scripts. Rolling the database backward automatically is refused, because that was the data-loss path. A database rollback after cutover requires the owner to accept the loss of transactions committed after the backup, and it is not armed.

Do not merge `feature/celeventic-unified-ecosystem` into production as part of this runbook.
