import { NextResponse } from "next/server";
import { refuseCeleFindDeviceRequest } from "@/services/celefind/devices.service";

/** These requests are refused. The handler does not read or write a device row. */
export function unavailableDevicePost(request: string) {
  return function POST() {
    const data = refuseCeleFindDeviceRequest(request);
    return NextResponse.json({ success: false, data }, { status: data.httpStatus });
  };
}
