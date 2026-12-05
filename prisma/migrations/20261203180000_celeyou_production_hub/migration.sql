-- CreateTable
CREATE TABLE "production_role_assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "operationalRole" TEXT NOT NULL,
    "extraPermissions" TEXT NOT NULL DEFAULT '[]',
    "deniedPermissions" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedByUserId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_role_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_skus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "skuCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "variant" TEXT,
    "material" TEXT,
    "color" TEXT,
    "chipSpec" TEXT,
    "unitCostMinor" INTEGER NOT NULL DEFAULT 0,
    "retailPriceMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "reorderThreshold" INTEGER NOT NULL DEFAULT 25,
    "trackerCapable" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "production_suppliers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "country" TEXT,
    "leadTimeDays" INTEGER,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "production_purchase_orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "poNumber" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "quantityOrdered" INTEGER NOT NULL,
    "quantityReceived" INTEGER NOT NULL DEFAULT 0,
    "unitCostMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "expectedAt" DATETIME,
    "receivedAt" DATETIME,
    "notes" TEXT,
    "createdByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_purchase_orders_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "production_suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_purchase_orders_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_inventory_lots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotCode" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "supplierId" TEXT,
    "purchaseOrderId" TEXT,
    "warehouseLocation" TEXT NOT NULL DEFAULT 'MAIN-VAULT',
    "initialQty" INTEGER NOT NULL DEFAULT 0,
    "availableQty" INTEGER NOT NULL DEFAULT 0,
    "reservedQty" INTEGER NOT NULL DEFAULT 0,
    "damagedQty" INTEGER NOT NULL DEFAULT 0,
    "quarantinedQty" INTEGER NOT NULL DEFAULT 0,
    "unitCostMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_inventory_lots_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_inventory_lots_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "production_suppliers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_inventory_lots_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "production_purchase_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_inventory_movements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "skuId" TEXT NOT NULL,
    "lotId" TEXT,
    "movementType" TEXT NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "previousQty" INTEGER NOT NULL,
    "nextQty" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "idempotencyKey" TEXT,
    "reason" TEXT NOT NULL,
    "actorUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_inventory_movements_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_inventory_movements_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "production_inventory_lots" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_hardware_compatibility" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "manufacturer" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "vendorId" TEXT,
    "productId" TEXT,
    "firmwarePattern" TEXT,
    "driverRequirements" TEXT,
    "osSupportJson" TEXT NOT NULL DEFAULT '[]',
    "connectionProtocol" TEXT NOT NULL,
    "adapterType" TEXT NOT NULL,
    "supportedChipsJson" TEXT NOT NULL DEFAULT '[]',
    "canRead" BOOLEAN NOT NULL DEFAULT false,
    "canWrite" BOOLEAN NOT NULL DEFAULT false,
    "canNdef" BOOLEAN NOT NULL DEFAULT false,
    "canFormat" BOOLEAN NOT NULL DEFAULT false,
    "canLock" BOOLEAN NOT NULL DEFAULT false,
    "testedAdapterVersion" TEXT,
    "compatibilityStatus" TEXT NOT NULL DEFAULT 'UNTESTED',
    "lastVerifiedAt" DATETIME,
    "knownLimitations" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "production_workstations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hostname" TEXT,
    "osPlatform" TEXT,
    "osArch" TEXT,
    "appVersion" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_PAIRING',
    "pairingCodeHash" TEXT,
    "pairingCodeExpiresAt" DATETIME,
    "credentialHash" TEXT,
    "pairedAt" DATETIME,
    "pairedByUserId" TEXT,
    "revokedAt" DATETIME,
    "revocationReason" TEXT,
    "lastHeartbeatAt" DATETIME,
    "capabilitiesJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_workstations_pairedByUserId_fkey" FOREIGN KEY ("pairedByUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_workstation_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workstationId" TEXT NOT NULL,
    "operatorUserId" TEXT NOT NULL,
    "sessionTokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_workstation_sessions_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_workstation_sessions_operatorUserId_fkey" FOREIGN KEY ("operatorUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_hardware_devices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workstationId" TEXT NOT NULL,
    "compatibilityId" TEXT,
    "adapterType" TEXT NOT NULL,
    "transportId" TEXT NOT NULL,
    "manufacturer" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "vendorId" TEXT,
    "productId" TEXT,
    "serialNumber" TEXT,
    "firmwareVersion" TEXT,
    "compatibilityStatus" TEXT NOT NULL DEFAULT 'UNTESTED',
    "capabilitiesJson" TEXT NOT NULL DEFAULT '{}',
    "diagnosticsJson" TEXT NOT NULL DEFAULT '{}',
    "isConnected" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_hardware_devices_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_hardware_devices_compatibilityId_fkey" FOREIGN KEY ("compatibilityId") REFERENCES "production_hardware_compatibility" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_workstation_commands" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workstationId" TEXT NOT NULL,
    "deviceId" TEXT,
    "jobId" TEXT,
    "physicalCardId" TEXT,
    "encodingOpId" TEXT,
    "operatorUserId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AUTHORIZED',
    "expiresAt" DATETIME NOT NULL,
    "dispatchedAt" DATETIME,
    "completedAt" DATETIME,
    "resultJson" TEXT,
    "errorCode" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_workstation_commands_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_workstation_commands_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "production_hardware_devices" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "conciergeOrderId" TEXT,
    "organizationId" TEXT,
    "customerUserId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "skuId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "priority" INTEGER NOT NULL DEFAULT 50,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "targetDeliveryAt" DATETIME,
    "notes" TEXT,
    "unitCostMinor" INTEGER NOT NULL DEFAULT 0,
    "totalCostMinor" INTEGER NOT NULL DEFAULT 0,
    "totalPriceMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "createdByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_orders_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_orders_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_batches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchCode" TEXT NOT NULL,
    "orderId" TEXT,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalJobs" INTEGER NOT NULL DEFAULT 0,
    "completedJobs" INTEGER NOT NULL DEFAULT 0,
    "failedJobs" INTEGER NOT NULL DEFAULT 0,
    "qcSamplePolicy" TEXT NOT NULL DEFAULT 'ALL',
    "qcSamplePercent" INTEGER NOT NULL DEFAULT 100,
    "requireCardRemovalBetweenJobs" BOOLEAN NOT NULL DEFAULT true,
    "activeJobId" TEXT,
    "createdByUserId" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_batches_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "production_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_print_artwork_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "supplierName" TEXT,
    "cardOrientation" TEXT NOT NULL DEFAULT 'LANDSCAPE',
    "widthMm" REAL NOT NULL DEFAULT 85.6,
    "heightMm" REAL NOT NULL DEFAULT 53.98,
    "bleedMm" REAL NOT NULL DEFAULT 2.0,
    "safeMarginMm" REAL NOT NULL DEFAULT 3.0,
    "cornerRadiusMm" REAL NOT NULL DEFAULT 3.18,
    "dpi" INTEGER NOT NULL DEFAULT 300,
    "profileConfigJson" TEXT NOT NULL DEFAULT '{}',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "production_print_jobs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT,
    "physicalCardId" TEXT,
    "digitalCardId" TEXT NOT NULL,
    "profileId" TEXT,
    "frontAssetUrl" TEXT,
    "backAssetUrl" TEXT,
    "qrDestinationUrl" TEXT NOT NULL,
    "qrVerifiedAt" DATETIME,
    "qrVerifiedMatch" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "artworkVersion" INTEGER NOT NULL DEFAULT 1,
    "approvedByUserId" TEXT,
    "approvedAt" DATETIME,
    "exportFormat" TEXT,
    "exportUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_print_jobs_digitalCardId_fkey" FOREIGN KEY ("digitalCardId") REFERENCES "digital_business_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_print_jobs_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "production_print_artwork_profiles" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_jobs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobCode" TEXT NOT NULL,
    "orderId" TEXT,
    "batchId" TEXT,
    "customerUserId" TEXT,
    "digitalCardId" TEXT NOT NULL,
    "physicalCardId" TEXT,
    "skuId" TEXT,
    "printProfileId" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 50,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "encodingStatus" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "qualityStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "assignedOperatorId" TEXT,
    "claimedByWorkstationId" TEXT,
    "leaseExpiresAt" DATETIME,
    "targetNfcUrl" TEXT,
    "instructions" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastErrorCode" TEXT,
    "lastErrorMessage" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_jobs_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "production_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "production_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_digitalCardId_fkey" FOREIGN KEY ("digitalCardId") REFERENCES "digital_business_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_printProfileId_fkey" FOREIGN KEY ("printProfileId") REFERENCES "production_print_artwork_profiles" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_assignedOperatorId_fkey" FOREIGN KEY ("assignedOperatorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_jobs_claimedByWorkstationId_fkey" FOREIGN KEY ("claimedByWorkstationId") REFERENCES "production_workstations" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_physical_cards" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publicToken" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "nfcDeviceId" TEXT,
    "digitalCardId" TEXT,
    "customerUserId" TEXT,
    "organizationId" TEXT,
    "skuId" TEXT,
    "productVariant" TEXT,
    "material" TEXT,
    "color" TEXT,
    "inventoryLotId" TEXT,
    "productionOrderId" TEXT,
    "productionBatchId" TEXT,
    "nfcUid" TEXT,
    "chipTechnology" TEXT,
    "chipManufacturer" TEXT,
    "detectedCapacityBytes" INTEGER,
    "nfcDestinationUrl" TEXT NOT NULL,
    "printedQrDestinationUrl" TEXT,
    "encodingStatus" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "qualityStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "lifecycleStatus" TEXT NOT NULL DEFAULT 'IN_STOCK',
    "productionOperatorId" TEXT,
    "workstationId" TEXT,
    "adapterUsed" TEXT,
    "deviceModel" TEXT,
    "encodedAt" DATETIME,
    "verifiedAt" DATETIME,
    "deliveredAt" DATETIME,
    "warrantyExpiresAt" DATETIME,
    "replacesCardId" TEXT,
    "replacedByCardId" TEXT,
    "revokedAt" DATETIME,
    "revocationReason" TEXT,
    "unitCostMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "isSimulatedData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_physical_cards_nfcDeviceId_fkey" FOREIGN KEY ("nfcDeviceId") REFERENCES "smartcard_nfc_devices" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_digitalCardId_fkey" FOREIGN KEY ("digitalCardId") REFERENCES "digital_business_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "production_skus" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "production_inventory_lots" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_productionOrderId_fkey" FOREIGN KEY ("productionOrderId") REFERENCES "production_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_productionBatchId_fkey" FOREIGN KEY ("productionBatchId") REFERENCES "production_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_productionOperatorId_fkey" FOREIGN KEY ("productionOperatorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_physical_cards_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_encoding_operations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "idempotencyKey" TEXT NOT NULL,
    "jobId" TEXT,
    "physicalCardId" TEXT NOT NULL,
    "workstationId" TEXT,
    "deviceId" TEXT,
    "operatorUserId" TEXT,
    "adapterType" TEXT NOT NULL,
    "adapterVersion" TEXT,
    "operationType" TEXT NOT NULL,
    "expectedUrl" TEXT,
    "targetChipUid" TEXT,
    "observedChipUid" TEXT,
    "observedCapacityBytes" INTEGER,
    "preWriteSnapshotJson" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AUTHORIZING',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "reconciliationNotes" TEXT,
    "correlationId" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "production_encoding_operations_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "production_jobs" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_operations_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_operations_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_operations_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "production_hardware_devices" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_operations_operatorUserId_fkey" FOREIGN KEY ("operatorUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_encoding_verifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "operationId" TEXT,
    "physicalCardId" TEXT NOT NULL,
    "verificationMethod" TEXT NOT NULL,
    "expectedDestination" TEXT NOT NULL,
    "actualDestination" TEXT,
    "payloadMatched" BOOLEAN NOT NULL DEFAULT false,
    "publicUrlReachable" BOOLEAN NOT NULL DEFAULT false,
    "verifiedByUserId" TEXT,
    "evidenceNotes" TEXT,
    "evidenceUrl" TEXT,
    "checkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_encoding_verifications_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "production_encoding_operations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_verifications_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_encoding_verifications_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_quality_inspections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT,
    "physicalCardId" TEXT NOT NULL,
    "inspectorUserId" TEXT NOT NULL,
    "checklistJson" TEXT NOT NULL DEFAULT '{}',
    "iphoneNfcTested" BOOLEAN NOT NULL DEFAULT false,
    "iphoneNfcPassed" BOOLEAN,
    "androidNfcTested" BOOLEAN NOT NULL DEFAULT false,
    "androidNfcPassed" BOOLEAN,
    "iphoneQrTested" BOOLEAN NOT NULL DEFAULT false,
    "iphoneQrPassed" BOOLEAN,
    "androidQrTested" BOOLEAN NOT NULL DEFAULT false,
    "androidQrPassed" BOOLEAN,
    "overallResult" TEXT NOT NULL DEFAULT 'PENDING',
    "quarantineReason" TEXT,
    "notes" TEXT,
    "evidenceUrl" TEXT,
    "inspectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_quality_inspections_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "production_jobs" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_quality_inspections_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_quality_inspections_inspectorUserId_fkey" FOREIGN KEY ("inspectorUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_dispatch_records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT,
    "batchId" TEXT,
    "physicalCardId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_PACKAGING',
    "packageCode" TEXT,
    "carrier" TEXT,
    "trackingNumber" TEXT,
    "recipientName" TEXT NOT NULL,
    "destinationAddress" TEXT,
    "packagedByUserId" TEXT,
    "packagedAt" DATETIME,
    "dispatchedByUserId" TEXT,
    "dispatchedAt" DATETIME,
    "deliveredAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_dispatch_records_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "production_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_dispatch_records_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "production_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_dispatch_records_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_warranty_claims" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "claimNumber" TEXT NOT NULL,
    "physicalCardId" TEXT NOT NULL,
    "customerUserId" TEXT,
    "claimType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "reason" TEXT NOT NULL,
    "resolutionNotes" TEXT,
    "replacementCardId" TEXT,
    "handledByUserId" TEXT,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "production_warranty_claims_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_warranty_claims_replacementCardId_fkey" FOREIGN KEY ("replacementCardId") REFERENCES "production_physical_cards" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_warranty_claims_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "production_warranty_claims_handledByUserId_fkey" FOREIGN KEY ("handledByUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_tracker_records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "physicalCardId" TEXT NOT NULL,
    "trackerManufacturer" TEXT NOT NULL,
    "trackerModel" TEXT NOT NULL,
    "ecosystem" TEXT NOT NULL,
    "certificationEvidence" TEXT,
    "hardwareSerial" TEXT,
    "batterySpec" TEXT,
    "chargingMethod" TEXT,
    "activationStatus" TEXT NOT NULL DEFAULT 'READY_FOR_CUSTOMER',
    "setupInstructions" TEXT,
    "nfcIndependentConfirmed" BOOLEAN NOT NULL DEFAULT true,
    "verifiedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "production_tracker_records_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_audit_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "correlationId" TEXT NOT NULL,
    "operatorUserId" TEXT,
    "workstationId" TEXT,
    "deviceId" TEXT,
    "physicalCardId" TEXT,
    "jobId" TEXT,
    "orderId" TEXT,
    "batchId" TEXT,
    "operationType" TEXT NOT NULL,
    "previousState" TEXT,
    "resultingState" TEXT,
    "authorizationResult" TEXT NOT NULL DEFAULT 'ALLOWED',
    "verificationResult" TEXT,
    "errorCode" TEXT,
    "adapterVersion" TEXT,
    "summary" TEXT NOT NULL,
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_audit_events_operatorUserId_fkey" FOREIGN KEY ("operatorUserId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_audit_events_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "production_workstations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_audit_events_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "production_hardware_devices" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "production_audit_events_physicalCardId_fkey" FOREIGN KEY ("physicalCardId") REFERENCES "production_physical_cards" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "production_role_assignments_userId_isActive_idx" ON "production_role_assignments"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "production_role_assignments_userId_operationalRole_key" ON "production_role_assignments"("userId", "operationalRole");

-- CreateIndex
CREATE UNIQUE INDEX "production_skus_skuCode_key" ON "production_skus"("skuCode");

-- CreateIndex
CREATE INDEX "production_skus_category_isActive_idx" ON "production_skus"("category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "production_suppliers_code_key" ON "production_suppliers"("code");

-- CreateIndex
CREATE INDEX "production_suppliers_isActive_idx" ON "production_suppliers"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "production_purchase_orders_poNumber_key" ON "production_purchase_orders"("poNumber");

-- CreateIndex
CREATE INDEX "production_purchase_orders_supplierId_status_idx" ON "production_purchase_orders"("supplierId", "status");

-- CreateIndex
CREATE INDEX "production_purchase_orders_skuId_status_idx" ON "production_purchase_orders"("skuId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "production_inventory_lots_lotCode_key" ON "production_inventory_lots"("lotCode");

-- CreateIndex
CREATE INDEX "production_inventory_lots_skuId_availableQty_idx" ON "production_inventory_lots"("skuId", "availableQty");

-- CreateIndex
CREATE INDEX "production_inventory_lots_warehouseLocation_idx" ON "production_inventory_lots"("warehouseLocation");

-- CreateIndex
CREATE UNIQUE INDEX "production_inventory_movements_idempotencyKey_key" ON "production_inventory_movements"("idempotencyKey");

-- CreateIndex
CREATE INDEX "production_inventory_movements_skuId_createdAt_idx" ON "production_inventory_movements"("skuId", "createdAt");

-- CreateIndex
CREATE INDEX "production_inventory_movements_lotId_createdAt_idx" ON "production_inventory_movements"("lotId", "createdAt");

-- CreateIndex
CREATE INDEX "production_hardware_compatibility_vendorId_productId_idx" ON "production_hardware_compatibility"("vendorId", "productId");

-- CreateIndex
CREATE INDEX "production_hardware_compatibility_compatibilityStatus_idx" ON "production_hardware_compatibility"("compatibilityStatus");

-- CreateIndex
CREATE UNIQUE INDEX "production_hardware_compatibility_manufacturer_model_adapterType_key" ON "production_hardware_compatibility"("manufacturer", "model", "adapterType");

-- CreateIndex
CREATE UNIQUE INDEX "production_workstations_code_key" ON "production_workstations"("code");

-- CreateIndex
CREATE INDEX "production_workstations_status_lastHeartbeatAt_idx" ON "production_workstations"("status", "lastHeartbeatAt");

-- CreateIndex
CREATE UNIQUE INDEX "production_workstation_sessions_sessionTokenHash_key" ON "production_workstation_sessions"("sessionTokenHash");

-- CreateIndex
CREATE INDEX "production_workstation_sessions_workstationId_expiresAt_idx" ON "production_workstation_sessions"("workstationId", "expiresAt");

-- CreateIndex
CREATE INDEX "production_hardware_devices_workstationId_isConnected_idx" ON "production_hardware_devices"("workstationId", "isConnected");

-- CreateIndex
CREATE UNIQUE INDEX "production_hardware_devices_workstationId_adapterType_transportId_key" ON "production_hardware_devices"("workstationId", "adapterType", "transportId");

-- CreateIndex
CREATE UNIQUE INDEX "production_workstation_commands_nonce_key" ON "production_workstation_commands"("nonce");

-- CreateIndex
CREATE UNIQUE INDEX "production_workstation_commands_idempotencyKey_key" ON "production_workstation_commands"("idempotencyKey");

-- CreateIndex
CREATE INDEX "production_workstation_commands_workstationId_status_expiresAt_idx" ON "production_workstation_commands"("workstationId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "production_workstation_commands_jobId_idx" ON "production_workstation_commands"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "production_orders_orderNumber_key" ON "production_orders"("orderNumber");

-- CreateIndex
CREATE INDEX "production_orders_status_priority_createdAt_idx" ON "production_orders"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "production_orders_customerUserId_idx" ON "production_orders"("customerUserId");

-- CreateIndex
CREATE INDEX "production_orders_organizationId_idx" ON "production_orders"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "production_batches_batchCode_key" ON "production_batches"("batchCode");

-- CreateIndex
CREATE INDEX "production_batches_status_createdAt_idx" ON "production_batches"("status", "createdAt");

-- CreateIndex
CREATE INDEX "production_batches_orderId_idx" ON "production_batches"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "production_print_artwork_profiles_name_key" ON "production_print_artwork_profiles"("name");

-- CreateIndex
CREATE INDEX "production_print_artwork_profiles_isActive_idx" ON "production_print_artwork_profiles"("isActive");

-- CreateIndex
CREATE INDEX "production_print_jobs_digitalCardId_status_idx" ON "production_print_jobs"("digitalCardId", "status");

-- CreateIndex
CREATE INDEX "production_print_jobs_physicalCardId_idx" ON "production_print_jobs"("physicalCardId");

-- CreateIndex
CREATE UNIQUE INDEX "production_jobs_jobCode_key" ON "production_jobs"("jobCode");

-- CreateIndex
CREATE INDEX "production_jobs_status_priority_createdAt_idx" ON "production_jobs"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "production_jobs_batchId_status_idx" ON "production_jobs"("batchId", "status");

-- CreateIndex
CREATE INDEX "production_jobs_orderId_status_idx" ON "production_jobs"("orderId", "status");

-- CreateIndex
CREATE INDEX "production_jobs_digitalCardId_idx" ON "production_jobs"("digitalCardId");

-- CreateIndex
CREATE INDEX "production_jobs_claimedByWorkstationId_leaseExpiresAt_idx" ON "production_jobs"("claimedByWorkstationId", "leaseExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "production_physical_cards_publicToken_key" ON "production_physical_cards"("publicToken");

-- CreateIndex
CREATE UNIQUE INDEX "production_physical_cards_serialNumber_key" ON "production_physical_cards"("serialNumber");

-- CreateIndex
CREATE UNIQUE INDEX "production_physical_cards_nfcDeviceId_key" ON "production_physical_cards"("nfcDeviceId");

-- CreateIndex
CREATE INDEX "production_physical_cards_digitalCardId_lifecycleStatus_idx" ON "production_physical_cards"("digitalCardId", "lifecycleStatus");

-- CreateIndex
CREATE INDEX "production_physical_cards_customerUserId_lifecycleStatus_idx" ON "production_physical_cards"("customerUserId", "lifecycleStatus");

-- CreateIndex
CREATE INDEX "production_physical_cards_lifecycleStatus_createdAt_idx" ON "production_physical_cards"("lifecycleStatus", "createdAt");

-- CreateIndex
CREATE INDEX "production_physical_cards_encodingStatus_verificationStatus_idx" ON "production_physical_cards"("encodingStatus", "verificationStatus");

-- CreateIndex
CREATE INDEX "production_physical_cards_nfcUid_idx" ON "production_physical_cards"("nfcUid");

-- CreateIndex
CREATE UNIQUE INDEX "production_encoding_operations_idempotencyKey_key" ON "production_encoding_operations"("idempotencyKey");

-- CreateIndex
CREATE INDEX "production_encoding_operations_physicalCardId_startedAt_idx" ON "production_encoding_operations"("physicalCardId", "startedAt");

-- CreateIndex
CREATE INDEX "production_encoding_operations_jobId_status_idx" ON "production_encoding_operations"("jobId", "status");

-- CreateIndex
CREATE INDEX "production_encoding_operations_status_startedAt_idx" ON "production_encoding_operations"("status", "startedAt");

-- CreateIndex
CREATE INDEX "production_encoding_verifications_physicalCardId_checkedAt_idx" ON "production_encoding_verifications"("physicalCardId", "checkedAt");

-- CreateIndex
CREATE INDEX "production_quality_inspections_physicalCardId_inspectedAt_idx" ON "production_quality_inspections"("physicalCardId", "inspectedAt");

-- CreateIndex
CREATE INDEX "production_quality_inspections_overallResult_inspectedAt_idx" ON "production_quality_inspections"("overallResult", "inspectedAt");

-- CreateIndex
CREATE INDEX "production_dispatch_records_status_createdAt_idx" ON "production_dispatch_records"("status", "createdAt");

-- CreateIndex
CREATE INDEX "production_dispatch_records_physicalCardId_idx" ON "production_dispatch_records"("physicalCardId");

-- CreateIndex
CREATE INDEX "production_dispatch_records_orderId_idx" ON "production_dispatch_records"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "production_warranty_claims_claimNumber_key" ON "production_warranty_claims"("claimNumber");

-- CreateIndex
CREATE INDEX "production_warranty_claims_status_openedAt_idx" ON "production_warranty_claims"("status", "openedAt");

-- CreateIndex
CREATE INDEX "production_warranty_claims_physicalCardId_idx" ON "production_warranty_claims"("physicalCardId");

-- CreateIndex
CREATE UNIQUE INDEX "production_tracker_records_physicalCardId_key" ON "production_tracker_records"("physicalCardId");

-- CreateIndex
CREATE INDEX "production_tracker_records_ecosystem_activationStatus_idx" ON "production_tracker_records"("ecosystem", "activationStatus");

-- CreateIndex
CREATE INDEX "production_audit_events_createdAt_idx" ON "production_audit_events"("createdAt");

-- CreateIndex
CREATE INDEX "production_audit_events_physicalCardId_createdAt_idx" ON "production_audit_events"("physicalCardId", "createdAt");

-- CreateIndex
CREATE INDEX "production_audit_events_operatorUserId_createdAt_idx" ON "production_audit_events"("operatorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "production_audit_events_correlationId_idx" ON "production_audit_events"("correlationId");

-- CreateIndex
CREATE INDEX "production_audit_events_operationType_createdAt_idx" ON "production_audit_events"("operationType", "createdAt");

