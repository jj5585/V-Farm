import { revalidatePath, revalidateTag } from "next/cache";

export function revalidateFarmData(farmId: string) {
  revalidateTag(`farm-${farmId}`);
  revalidatePath("/");
}

export function revalidateUserAuth(authId: string) {
  revalidateTag(`user-${authId}`);
}
