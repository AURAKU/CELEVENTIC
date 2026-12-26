import { notFound } from "next/navigation";
import { buildPublicPageMetadata } from "@/lib/seo/metadata";
import { getProductPage, allProductSlugs } from "@/lib/seo/product-pages";
import { ProductLandingPage } from "@/components/seo/product-landing-page";

export function generateStaticParams() {
  return allProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = getProductPage(slug);
  if (!page) return { title: "Product Not Found" };
  return buildPublicPageMetadata(page);
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = getProductPage(slug);
  if (!page) notFound();
  return <ProductLandingPage page={page} />;
}