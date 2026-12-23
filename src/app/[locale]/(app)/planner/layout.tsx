import { PlannerTabs } from "@/features/planner/components/PlannerTabs";

export default function PlannerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl">
      <PlannerTabs />
      {children}
    </div>
  );
}
