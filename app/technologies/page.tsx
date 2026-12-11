import { LibraryBrowser } from "@/components/Library";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { ALL_TECH, CATEGORIES } from "@/lib/catalog";

export const metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Library" }]} />
      <PageBody>
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Library</h1>
          <p className="mt-1 text-[14px] text-muted">
            {ALL_TECH.length} technologies in {CATEGORIES.length} categories. Pick any one and build a project on it.
          </p>
        </div>
        <LibraryBrowser />
      </PageBody>
    </>
  );
}
