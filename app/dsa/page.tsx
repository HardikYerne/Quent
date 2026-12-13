import { DsaPatterns } from "@/components/DsaPatterns";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { DSA_PATTERNS, DSA_PROBLEM_COUNT } from "@/lib/dsa";

export const metadata = { title: "DSA Patterns" };

export default function DsaPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "DSA Patterns" }]} />
      <PageBody>
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">DSA by pattern</h1>
          <p className="mt-1 text-[14px] text-muted">
            {DSA_PROBLEM_COUNT} LeetCode problems in {DSA_PATTERNS.length} patterns. Work through the patterns in order, and solve each
            pattern&apos;s problems from top to bottom (easy to hard). Tick a problem when you solve it.
          </p>
        </div>
        <DsaPatterns />
      </PageBody>
    </>
  );
}
