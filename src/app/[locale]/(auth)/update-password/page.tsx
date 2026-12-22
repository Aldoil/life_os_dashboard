import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UpdatePasswordForm } from "@/features/auth/components/UpdatePasswordForm";
import { PASSWORD_RECOVERY_COOKIE } from "@/features/auth/redirects";
import { serverEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function UpdatePasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const code = typeof query.code === "string" ? query.code : null;
  if (code) {
    const flowId =
      typeof query.sb_flow_id === "string" ? query.sb_flow_id : null;
    const callback = new URLSearchParams({
      code,
      next: `/${locale}/update-password`,
    });
    if (flowId) callback.set("sb_flow_id", flowId);
    redirect(`/auth/confirm?${callback}`);
  }

  const cookieStore = await cookies();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value !== "1" ||
    !user ||
    user.id !== serverEnv().OWNER_USER_ID
  ) {
    redirect(`/${locale}/login?authError=invalidLink`);
  }

  return <UpdatePasswordForm locale={locale} />;
}
