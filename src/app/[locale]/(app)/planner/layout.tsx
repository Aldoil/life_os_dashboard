import { Suspense } from "react";
import { PlannerTabs } from "@/features/planner/components/PlannerTabs";
import { DueReminders } from "@/features/reminders/components/DueReminders";
import { checkOwnerSession } from "@/lib/auth/session";

export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  // The due-reminders banner polls an owner-only API; without an owner session (local preview,
  // demo-only visitors) it would just produce 401 noise, so it is only mounted for the owner.
  const owner = (await checkOwnerSession()).status === "ok";
  return (
    <div className="mx-auto max-w-5xl">
      <PlannerTabs />
      {owner ? (
        <Suspense fallback={null}>
          <DueReminders />
        </Suspense>
      ) : null}
      {children}
    </div>
  );
}
