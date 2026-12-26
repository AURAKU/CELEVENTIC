import { getSession } from "@/lib/auth";
import { ensureHardwareCartToken, readHardwareCartToken } from "@/lib/celeyou-hardware/cart-cookie";
import { mergeSaved } from "@/services/celeyou-hardware/commerce.service";

/** Guest cookie saves merge onto the signed-in account. Hardware saved items stay on the file store. */
export async function hardwareSavedOwnerKey(): Promise<string> {
  const session = await getSession();
  if (session?.user?.id) {
    const guestToken = await readHardwareCartToken();
    if (guestToken) {
      await mergeSaved(`guest:${guestToken}`, `user:${session.user.id}`);
    }
    return `user:${session.user.id}`;
  }
  const token = (await readHardwareCartToken()) ?? (await ensureHardwareCartToken());
  return `guest:${token}`;
}
