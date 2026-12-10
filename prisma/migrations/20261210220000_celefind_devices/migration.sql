-- Owner registration of a CeleFind device (additive; SQLite dev).
-- Columns are the owner, the device class, the display name, ACTIVE or REMOVED, and timestamps.
-- No coordinates or a tracking reading.
-- Do not apply this file to production from the sandbox change that added it.

CREATE TABLE "celefind_devices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerUserId" TEXT NOT NULL,
    "deviceClass" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celefind_devices_deviceClass_check" CHECK ("deviceClass" IN (
        'CELEYOU_STANDARD',
        'CELEYOU_TRACKING_CARD',
        'BLUETOOTH_ACCESSORY',
        'GPS_ACCESSORY',
        'KEY_TRACKER',
        'LUGGAGE_TRACKER',
        'VEHICLE_TRACKER',
        'OTHER_CONNECTED'
    )),
    CONSTRAINT "celefind_devices_status_check" CHECK ("status" IN ('ACTIVE', 'REMOVED')),
    CONSTRAINT "celefind_devices_displayName_check" CHECK (length(trim("displayName")) > 0),
    CONSTRAINT "celefind_devices_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "celefind_devices_ownerUserId_status_idx" ON "celefind_devices"("ownerUserId", "status");
