import { notFound } from "next/navigation";
import { TechBody } from "@/components/Library";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { ALL_TECH, getCatalogTech, getCategory } from "@/lib/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_TECH.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: getCatalogTech((await params).slug)?.name ?? "Technology" };
}

export default async function TechnologyPage({ params }: { params: Promise<{ slug: string }> }) {
  const tech = getCatalogTech((await params).slug);
  if (!tech) notFound();
  const cat = getCategory(tech.categories[0])!;
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Library", href: "/technologies" },
          { label: cat.name, href: `/technologies/${cat.slug}` },
          { label: tech.name },
        ]}
      />
      <PageBody>
        <TechBody slug={tech.slug} />
      </PageBody>
    </>
  );
}
