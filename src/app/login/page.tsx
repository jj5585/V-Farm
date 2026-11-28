import { redirect } from "next/navigation";
import { getSupabaseAuthUser } from "@/lib/auth";
import { getSupabaseEnv } from "@/lib/supabase/server";
import { LoginCard } from "@/components/LoginCard";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const authUser = await getSupabaseAuthUser();
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : null;

  if (authUser && !params.error) {
    redirect(nextPath ?? "/");
  }

  const { isConfigured } = getSupabaseEnv();

  return (
    <LoginCard
      nextPath={nextPath}
      errorMessage={params.error ?? null}
      isConfigured={isConfigured}
    />
  );
}
