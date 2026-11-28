import { redirect } from "next/navigation";
import {
  getSupabaseAuthUser,
  syncPrismaUserFromSupabase,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "@/components/OnboardingWizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const authUser = await getSupabaseAuthUser();
  if (!authUser) {
    redirect("/login");
  }

  const user = await syncPrismaUserFromSupabase(authUser);

  const existingMembership = await prisma.farmMember.findFirst({
    where: { userId: user.id },
  });
  if (existingMembership) {
    redirect("/");
  }

  return (
    <OnboardingWizard defaultOwnerName={user.name} userEmail={user.email} />
  );
}
