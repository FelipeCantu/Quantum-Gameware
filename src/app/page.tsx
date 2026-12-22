// src/app/page.tsx: home (DESIGN.md composition: hero, category index, team picks, statement).
import Link from 'next/link';
import { getProducts } from '../sanity/lib/queries';
import type { Product } from '@/types';
import Hero from '@/components/home/Hero';
import DepartmentBento, { type BentoDept } from '@/components/home/DepartmentBento';
import ProductGrid from '@/components/ProductGrid';
import { brandCount, hasPhoto } from '@/lib/catalog';
import { catalogTree, leafSlug } from '@/data/taxonomy';
import { site } from '@/data/site';

export const revalidate = 60;

type Listed = Product & { isFeatured?: boolean };

export default async function Home() {
  let products: Listed[] = [];
  try {
    products = await getProducts();
  } catch (error) {
    console.error('Error fetching products:', error);
  }

  const featured = products
    .filter((p) => p.isFeatured)
    .sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)))
    .slice(0, 8);
  const tree = catalogTree(products);
  const leafCount = tree.reduce((n, d) => n + d.leaves.length, 0);

  // Departments section: per department, up to four real photos (one per category first, then the
  // rest of the department's photographed gear) and each category's lowest price.
  const withPhoto = products.filter((p) => typeof p.image === 'string' && p.image.length > 0);
  const depts: BentoDept[] = tree.map((d) => {
    const inDept = withPhoto.filter((p) => d.leaves.some((l) => l.slug === leafSlug(p)));
    const plates: BentoDept['plates'] = [];
    const take = (p: Listed) => {
      if (plates.length < 4 && !plates.some((x) => x.src === p.image)) plates.push({ src: p.image, leaf: leafSlug(p) ?? '' });
    };
    d.leaves.forEach((l) => {
      const pick = inDept.find((p) => leafSlug(p) === l.slug && p.isFeatured) ?? inDept.find((p) => leafSlug(p) === l.slug);
      if (pick) take(pick);
    });
    inDept.forEach(take);
    return {
      slug: d.slug,
      name: d.name,
      blurb: d.blurb,
      count: d.count,
      plates,
      leaves: d.leaves.map((l) => {
        const prices = products.filter((p) => leafSlug(p) === l.slug && p.price > 0).map((p) => p.price);
        return { name: l.name, slug: l.slug, count: l.count, from: prices.length ? Math.min(...prices) : undefined };
      }),
    };
  });

  const facts = [
    { value: String(products.length), label: 'products in the catalog' },
    { value: String(brandCount(products)), label: 'brands, from Logitech to Herman Miller' },
    { value: String(leafCount), label: `kinds of gear in ${tree.length} departments` },
    { value: '$0', label: 'shipping, on every order' },
  ];

  return (
    <>
      <Hero />

      <section className="section section--tight depts-section" aria-labelledby="index-title">
        <div className="depts-head">
          <div className="section-head">
            <h2 id="index-title" className="section-head__title" data-split="lines">Everything for the desk</h2>
            <p className="section-head__text">Four departments, every category with what is in it right now. Pick one to see the gear.</p>
          </div>
          <dl className="depts-head__spec mono">
            <div><dt>Departments</dt><dd data-measure>{String(tree.length).padStart(2, '0')}</dd></div>
            <div><dt>Categories</dt><dd data-measure>{String(leafCount).padStart(2, '0')}</dd></div>
            <div><dt>In the catalog</dt><dd data-measure>{products.length}</dd></div>
          </dl>
        </div>
        <DepartmentBento depts={depts} />
      </section>

      {featured.length > 0 && (
        <section className="section" aria-labelledby="picks-title">
          <div className="section-head section-head--row">
            <h2 id="picks-title" className="section-head__title" data-split="lines">Picked by the team</h2>
            <Link href="/products" className="text-link">See all {products.length} products</Link>
          </div>
          <ProductGrid products={featured} />
        </section>
      )}

      <section className="statement" aria-labelledby="statement-title">
        <h2 id="statement-title" className="sr-only">How we price</h2>
        <p className="statement__text" data-split="lines">{site.pricing}</p>
        <dl className="facts">
          {facts.map((f) => (
            <div key={f.label} className="facts__item" data-reveal="up">
              <dt className="facts__label">{f.label}</dt>
              <dd className="facts__value mono">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
