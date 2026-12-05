import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "./test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("celeyou-phase6-");
process.env.DATABASE_URL = databaseUrl;

describe("Phase 6 Integration: Batch Engine, Card-Removal Interlock, Inventory, Print & QC", () => {
  let adminUserId: string;
  let card1Id: string;
  let card2Id: string;
  let workstation1Id: string;
  let workstation2Id: string;

  before(async () => {
    const { prisma } = await import("@/lib/prisma");
    const admin = await prisma.user.create({
      data: {
        email: `p6-admin-${randomUUID().slice(0, 6)}@celeventic.test`,
        name: "Phase6 Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      },
    });
    adminUserId = admin.id;

    const c1 = await prisma.digitalBusinessCard.create({
      data: {
        userId: adminUserId,
        slug: `corp-alice-${randomUUID().slice(0, 6)}`,
        displayName: "Alice Mensah",
        title: "Operations Director",
        company: "Aura Group",
      },
    });
    const c2 = await prisma.digitalBusinessCard.create({
      data: {
        userId: adminUserId,
        slug: `corp-kwame-${randomUUID().slice(0, 6)}`,
        displayName: "Kwame Boateng",
        title: "Engineering Lead",
        company: "Aura Group",
      },
    });
    card1Id = c1.id;
    card2Id = c2.id;

    const { createWorkstationAndMintPairingCode, pairWorkstationWithCode } = await import(
      "../workstation.service"
    );
    const w1 = await createWorkstationAndMintPairingCode({
      code: "BENCH-P6-A",
      name: "Bench A",
      actorUserId: adminUserId,
    });
    const p1 = await pairWorkstationWithCode({
      workstationCode: "BENCH-P6-A",
      pairingCode: w1.pairingCode,
      osPlatform: "darwin",
      osArch: "arm64",
      appVersion: "1.0.0",
    });
    const w2 = await createWorkstationAndMintPairingCode({
      code: "BENCH-P6-B",
      name: "Bench B",
      actorUserId: adminUserId,
    });
    const p2 = await pairWorkstationWithCode({
      workstationCode: "BENCH-P6-B",
      pairingCode: w2.pairingCode,
      osPlatform: "win32",
      osArch: "x64",
      appVersion: "1.0.0",
    });
    workstation1Id = p1.workstationId;
    workstation2Id = p2.workstationId;
  });

  after(async () => {
    const { prisma } = await import("@/lib/prisma");
    await prisma.$disconnect();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("imports corporate CSV batch, rejects invalid/duplicate CSV, and enforces card-removal interlock (#27)", async () => {
    const { prisma } = await import("@/lib/prisma");
    const {
      claimNextJobForWorkstation,
      getBatchCompletionReport,
      importBatchFromCsv,
      updateBatchState,
    } = await import("../batch.service");

    const c1 = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: card1Id } });
    const c2 = await prisma.digitalBusinessCard.findUniqueOrThrow({ where: { id: card2Id } });

    await assert.rejects(() =>
      importBatchFromCsv({
        batchName: "Bad Dup Batch",
        customerName: "Aura Group",
        csvText: `slug,instructions\n${c1.slug},Note\n${c1.slug},Dup`,
        actorUserId: adminUserId,
      })
    );

    const created = await importBatchFromCsv({
      batchName: "Aura Executive Batch",
      customerName: "Aura Group",
      csvText: `slug,instructions\n${c1.slug},Gold card\n${c2.slug},Black card`,
      requireCardRemovalBetweenJobs: true,
      actorUserId: adminUserId,
    });
    assert.equal(created.jobs.length, 2);
    const batchId = created.batch!.id;

    // Claim job 1 on Workstation 1
    const job1 = await claimNextJobForWorkstation({
      workstationId: workstation1Id,
      batchId,
      operatorUserId: adminUserId,
      previousCardRemovedConfirmed: true,
    });
    assert.ok(job1);

    // Concurrent workstation 2 claims job 2 (never collides with job 1)
    const job2 = await claimNextJobForWorkstation({
      workstationId: workstation2Id,
      batchId,
      operatorUserId: adminUserId,
      previousCardRemovedConfirmed: true,
    });
    assert.ok(job2);
    assert.notEqual(job1.id, job2.id);

    // Scenario #27: release job1 cleanly back to QUEUED, then try claiming next without card-removal confirmation
    await prisma.productionJob.update({
      where: { id: job1.id },
      data: { status: "VERIFIED", claimedByWorkstationId: null, leaseExpiresAt: null },
    });
    await prisma.productionJob.update({
      where: { id: job2.id },
      data: { status: "QUEUED", claimedByWorkstationId: null, leaseExpiresAt: null },
    });

    await assert.rejects(
      () =>
        claimNextJobForWorkstation({
          workstationId: workstation1Id,
          batchId,
          operatorUserId: adminUserId,
          previousCardRemovedConfirmed: false,
        }),
      (e: { code?: string }) => e.code === "PRODUCTION_JOB_CONFLICT"
    );

    // Pause blocks claims; resume enables claims
    await updateBatchState({ batchId, action: "PAUSE", actorUserId: adminUserId });
    await assert.rejects(() =>
      claimNextJobForWorkstation({
        workstationId: workstation1Id,
        batchId,
        operatorUserId: adminUserId,
        previousCardRemovedConfirmed: true,
      })
    );
    await updateBatchState({ batchId, action: "RESUME", actorUserId: adminUserId });
    const reclaimed = await claimNextJobForWorkstation({
      workstationId: workstation1Id,
      batchId,
      operatorUserId: adminUserId,
      previousCardRemovedConfirmed: true,
    });
    assert.ok(reclaimed);

    const report = await getBatchCompletionReport(batchId);
    assert.equal(report.batch.totalJobs, 2);
  });

  it("enforces transactional inventory movements & prevents negative stock without override", async () => {
    const {
      executeInventoryMovement,
      listInventoryAndSupplyChain,
      receiveInventoryLot,
    } = await import("../inventory.service");

    const list = await listInventoryAndSupplyChain({});
    const sku = list.skus[0]!;
    const lot = await receiveInventoryLot({
      skuId: sku.id,
      quantity: 10,
      unitCostMinor: 2500,
      warehouseLocation: "TEST-VAULT",
      actorUserId: adminUserId,
    });
    assert.equal(lot.availableQty, 10);

    await executeInventoryMovement({
      lotId: lot.id,
      movementType: "RESERVE",
      quantity: 4,
      reason: "Order allocation",
      actorUserId: adminUserId,
    });
    await executeInventoryMovement({
      lotId: lot.id,
      movementType: "CONSUME",
      quantity: 4,
      reason: "Batch encoded",
      actorUserId: adminUserId,
    });

    await assert.rejects(
      () =>
        executeInventoryMovement({
          lotId: lot.id,
          movementType: "ADJUST_DOWN",
          quantity: 10,
          reason: "Should block negative",
          actorUserId: adminUserId,
        }),
      (e: { code?: string }) => e.code === "INVENTORY_UNAVAILABLE"
    );
  });

  it("generates verified SVG, PNG & PDF print artwork and enforces QR protection + QC quarantine gates", async () => {
    const { prisma } = await import("@/lib/prisma");
    const { approvePrintJob, generatePrintJobArtwork } = await import("../print.service");
    const { submitQualityInspection } = await import("../qc.service");
    const { assertCardEligibleForDispatch } = await import("@/lib/celeyou-production/state-machine");

    const pdfJob = await generatePrintJobArtwork({
      digitalCardId: card1Id,
      exportFormat: "PDF",
      actorUserId: adminUserId,
    });
    assert.equal(pdfJob.qrVerifiedMatch, true);
    assert.ok(pdfJob.exportUrl?.startsWith("data:application/pdf;base64,"));

    const pngJob = await generatePrintJobArtwork({
      digitalCardId: card1Id,
      exportFormat: "PNG",
      actorUserId: adminUserId,
    });
    assert.ok(pngJob.exportUrl?.startsWith("data:image/png;base64,"));

    const approved = await approvePrintJob({ printJobId: pdfJob.id, actorUserId: adminUserId });
    assert.equal(approved.status, "APPROVED");

    // Pick a physical card created in the batch above
    const phys = await prisma.physicalCard.findFirstOrThrow({
      where: { digitalCardId: card1Id },
    });

    // Cannot pass QC while unverified
    const allTrueChecklist = {
      correctCustomer: true,
      correctDigitalCard: true,
      correctPhysicalProduct: true,
      correctFrontArtwork: true,
      correctBackArtwork: true,
      correctCustomerPhoto: true,
      correctPrintedName: true,
      correctBranding: true,
      correctQrDestination: true,
      correctNfcDestination: true,
      nfcReadbackVerified: true,
      publicUrlReachable: true,
      physicalConditionOk: true,
      packagingConditionOk: true,
    };

    await assert.rejects(
      () =>
        submitQualityInspection({
          physicalCardId: phys.id,
          inspectorUserId: adminUserId,
          checklist: allTrueChecklist,
          overallResult: "PASSED",
        }),
      (e: { code?: string }) => e.code === "NDEF_VERIFICATION_FAILED"
    );

    // Cannot claim iPhone tap passed if not physically tested
    await assert.rejects(() =>
      submitQualityInspection({
        physicalCardId: phys.id,
        inspectorUserId: adminUserId,
        checklist: allTrueChecklist,
        iphoneNfcTested: false,
        iphoneNfcPassed: true,
        overallResult: "QUARANTINED",
        quarantineReason: "Check",
      })
    );

    // Quarantine card & verify dispatch gate blocks it
    await submitQualityInspection({
      physicalCardId: phys.id,
      inspectorUserId: adminUserId,
      checklist: { ...allTrueChecklist, physicalConditionOk: false },
      overallResult: "QUARANTINED",
      quarantineReason: "Surface scratch near corner",
    });

    const quarantined = await prisma.physicalCard.findUniqueOrThrow({ where: { id: phys.id } });
    assert.equal(quarantined.qualityStatus, "QUARANTINED");
    assert.throws(() =>
      assertCardEligibleForDispatch({
        lifecycleStatus: "ASSIGNED",
        qualityStatus: quarantined.qualityStatus,
        verificationStatus: "AUTO_VERIFIED",
      })
    );
  });
});
