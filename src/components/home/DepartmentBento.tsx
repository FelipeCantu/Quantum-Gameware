'use client';
// Departments (DESIGN.md, home section 2): the four departments as instrument panels in a bento.
// Each panel holds a small rig of real product photos on white plates. The plates arrive as
// cobalt and gill ghosts and collapse when the panel is observed; the pointer tilts the rig so the
// plates part in depth; hovering or focusing a category row brings its plate forward and sets the
// stage readout (category and starting price). Phones get the panels as a swipeable track with a
// mono pager. Reduced motion: no ghosts, no tilt, the observed state at once.
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { gsap } from 'gsap';
import { usePage } from '@/engine/next';
import { isTouch, prefersReducedMotion } from '@/engine';

export type BentoLeaf = { name: string; slug: string; count: number; from?: number };
export type BentoPlate = { src: string; leaf: string };
export type BentoDept = {
  slug: string;
  name: string;
  blurb: string;
  count: number;
  leaves: BentoLeaf[];
  plates: BentoPlate[];
};

const pad = (n: number) => String(n).padStart(2, '0');
const money = (n?: number) => (n === undefined ? '' : `$${n.toFixed(2).replace(/\.00$/, '')}`);

function Panel({ d, i }: { d: BentoDept; i: number }) {
  const first = d.leaves.find((l) => d.plates.some((p) => p.leaf === l.slug)) ?? d.leaves[0];
  const [active, setActive] = useState<string | null>(null);
  const shown = d.leaves.find((l) => l.slug === active) ?? first;
  // Only dim the rig when the category in focus has a plate to bring forward.
  const lit = active && d.plates.some((p) => p.leaf === active) ? active : null;

  return (
    <article
      className={`dept ${i % 3 === 0 ? '' : 'dept--ink'}`}
      data-dept
      data-active={active ?? undefined}
      aria-labelledby={`dept-${d.slug}`}
      onPointerLeave={() => setActive(null)}
    >
     <div className="dept__inner">
      <div className="dept__top mono">
        <span className="dept__no">{pad(i + 1)} / Department</span>
        <span className="dept__count">
          <span data-measure>{d.count}</span> products
          <svg className="dept__go" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </span>
      </div>

      <div className="dept__head">
        <h3 id={`dept-${d.slug}`} className="dept__name">
          <Link href={`/categories/${d.slug}`} className="dept__link">{d.name}</Link>
        </h3>
        <p className="dept__blurb">{d.blurb}</p>
      </div>

      <div className="dept__stage" aria-hidden="true">
        <div className="dept__rig" data-rig>
          {d.plates.map((p, n) => (
            <span
              key={p.src}
              className={`dept__plate ${lit === p.leaf ? 'is-front' : ''} ${lit && lit !== p.leaf ? 'is-back' : ''}`}
              style={{ '--n': n } as React.CSSProperties}
            >
              <span className="dept__float">
                <Image src={p.src} alt="" fill sizes="(max-width: 767px) 40vw, 16vw" className="dept__ghost dept__ghost--q" />
                <Image src={p.src} alt="" fill sizes="(max-width: 767px) 40vw, 16vw" className="dept__ghost dept__ghost--g" />
                <Image src={p.src} alt="" fill sizes="(max-width: 767px) 40vw, 16vw" className="dept__photo" />
              </span>
            </span>
          ))}
        </div>
        {shown && (
          <p className="dept__readout mono">
            <span className="dept__dot" />
            <span>{shown.name}</span>
            {shown.from !== undefined && <span className="dept__from">from {money(shown.from)}</span>}
          </p>
        )}
      </div>

      <ul className="dept__leaves">
        {d.leaves.map((l) => (
          <li key={l.slug}>
            <Link
              href={`/categories/${l.slug}`}
              className="dept__leaf"
              onPointerEnter={() => setActive(l.slug)}
              onFocus={() => setActive(l.slug)}
              onBlur={() => setActive(null)}
            >
              <span className="dept__leaf-name">{l.name}</span>
              <span className="dept__leaf-count mono">{l.count}</span>
              <svg className="dept__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            </Link>
          </li>
        ))}
      </ul>

     </div>
    </article>
  );
}

export default function DepartmentBento({ depts }: { depts: BentoDept[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  usePage(() => {
    const track = trackRef.current;
    if (!track) return;
    const panels = [...track.querySelectorAll<HTMLElement>('[data-dept]')];
    const off: (() => void)[] = [];

    // Observation: each panel collapses its ghosts the first time it is mostly in view.
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-observed');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -15% 0px', threshold: 0.2 });
    panels.forEach((p) => io.observe(p));
    off.push(() => io.disconnect());

    // Idle float runs only while a panel is on screen.
    const vis = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle('is-live', e.isIntersecting));
    });
    panels.forEach((p) => vis.observe(p));
    off.push(() => vis.disconnect());

    // Phone pager: which panel the track is snapped to.
    const onTrack = () => {
      const w = panels[0]?.getBoundingClientRect().width || 1;
      setPage(Math.min(panels.length - 1, Math.round(track.scrollLeft / (w * 1.04))));
    };
    track.addEventListener('scroll', onTrack, { passive: true });
    off.push(() => track.removeEventListener('scroll', onTrack));

    // Depth: the pointer tilts each rig; plates sit at different depths, so they part.
    if (!isTouch() && !prefersReducedMotion()) {
      panels.forEach((panel) => {
        const rig = panel.querySelector<HTMLElement>('[data-rig]');
        if (!rig) return;
        const rx = gsap.quickTo(rig, 'rotationX', { duration: 0.8, ease: 'power3.out' });
        const ry = gsap.quickTo(rig, 'rotationY', { duration: 0.8, ease: 'power3.out' });
        const move = (e: PointerEvent) => {
          const r = panel.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          ry(px * 16);
          rx(py * -12);
        };
        const leave = () => { rx(0); ry(0); };
        panel.addEventListener('pointermove', move);
        panel.addEventListener('pointerleave', leave);
        off.push(() => {
          panel.removeEventListener('pointermove', move);
          panel.removeEventListener('pointerleave', leave);
        });
      });
    }

    return () => off.forEach((f) => f());
  });

  return (
    <div className="depts">
      <div className="depts__track" ref={trackRef}>
        {depts.map((d, i) => <Panel key={d.slug} d={d} i={i} />)}
      </div>
      <div className="depts__pager mono" aria-hidden="true">
        <span>{pad(page + 1)} / {pad(depts.length)}</span>
        <span className="depts__bar">
          <span style={{ width: `${((page + 1) / depts.length) * 100}%` }} />
        </span>
        <span>Swipe</span>
      </div>
    </div>
  );
}
