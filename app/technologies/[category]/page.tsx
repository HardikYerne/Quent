import { notFound } from "next/navigation";
import { CategoryIcon } from "@/components/icons";
import { CategoryBody } from "@/components/Library";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { CATEGORIES, getCategory } from "@/lib/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }) {
  return { title: getCategory((await params).category)?.name ?? "Category" };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const cat = getCategory((await params).category);
  if (!cat) notFound();
  return (
    <>
      <PageHeader crumbs={[{ label: "Library", href: "/technologies" }, { label: cat.name }]} />
      <PageBody>
        <div className="mb-6 flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-fg">
            <CategoryIcon slug={cat.slug} size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{cat.name}</h1>
            <p className="text-[13px] text-muted">{cat.items.length} technologies · hover one and press + to start a project</p>
          </div>
        </div>
        <CategoryBody slug={cat.slug} />
      </PageBody>
    </>
  );
}
