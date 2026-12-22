"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const SCENES = [
  {
    step: "01",
    label: "THE LAND",
    title: "Agricultural Heritage Across Maharashtra",
    body: "Everyday grains grown in familiar seasonal soils across Indian heartlands — respecting regional rhythms before anything reaches the mill.",
    image: "/images/brand/01-wheat-fields-sunrise.jpg",
    alt: "Golden wheat fields at sunrise in Maharashtra",
  },
  {
    step: "02",
    label: "THE GRAIN",
    title: "Selected, Cleaned & Inspected",
    body: "Whole wheat, jowar, bajra, ragi, and chana dal are checked visually and cleaned carefully before milling to reduce husk and dust.",
    image: "/images/brand/02-grain-hands-macro.jpg",
    alt: "Close-up of farmer's hands pouring golden wheat grains",
  },
  {
    step: "03",
    label: "THE PROCESS",
    title: "Measured Milling for Daily Texture",
    body: "Milled in practical batches designed for soft everyday phulkas and traditional bhakri — without exaggerated claims or unnecessary additives.",
    image: "/images/brand/03-pouch-wooden-table.jpg",
    alt: "VIRAT AATA matte kraft pouch on rustic teak table",
  },
  {
    step: "04",
    label: "THE FLOUR",
    title: "Fine Aroma, Honest Texture",
    body: "Packed cleanly inside matte protective pouches sized for households, local kirana stores, and small kitchens.",
    image: "/images/brand/04-flour-wooden-bowl.jpg",
    alt: "Freshly milled flour heaped in wooden bowl",
  },
  {
    step: "05",
    label: "THE KITCHEN",
    title: "Made for Everyday Family Tables",
    body: "From morning tiffins to evening meals — warm rotis and bhakri rooted in local kitchens and everyday affordability.",
    image: "/images/brand/05-fresh-rotis-steam.jpg",
    alt: "Steaming fresh rotis in woven basket with brass bowl",
  },
];

export function GrainJourneySection() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !containerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".grain-scene").forEach((el) => {
        gsap.from(el.querySelectorAll(".scene-reveal"), {
          y: 28,
          opacity: 0,
          duration: 0.75,
          stagger: 0.12,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 78%",
            once: true,
          },
        });

        const img = el.querySelector(".scene-photo");
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.07 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.6,
              },
            }
          );
        }
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="journey"
      ref={containerRef}
      className="bg-[#102A20] text-[#FAF7EF] py-20 sm:py-28 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-[#E2BE78]">
            The Journey of a Grain
          </p>
          <h2 className="editorial-section-title font-display font-semibold text-white">
            From Grain to Flour.
          </h2>
          <p className="text-sm sm:text-base text-[#FAF7EF]/75 leading-relaxed">
            Five quiet chapters tracing how everyday grains move from field and cleaning through milling and local Maharashtra kitchens.
          </p>
        </div>

        <div className="space-y-16 sm:space-y-24">
          {SCENES.map((scene, idx) => {
            const reverse = idx % 2 === 1;
            return (
              <div
                key={scene.step}
                className="grain-scene grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
              >
                <div
                  className={`lg:col-span-7 overflow-hidden rounded-[32px] border border-white/10 ${
                    reverse ? "lg:order-2" : ""
                  }`}
                >
                  <img
                    src={scene.image}
                    alt={scene.alt}
                    loading="lazy"
                    className="scene-photo w-full aspect-[16/10] object-cover will-change-transform"
                  />
                </div>

                <div
                  className={`lg:col-span-5 space-y-4 ${reverse ? "lg:order-1" : ""}`}
                >
                  <div className="scene-reveal flex items-center gap-3">
                    <span className="font-display text-4xl font-light text-[#E2BE78]">
                      {scene.step}
                    </span>
                    <span className="h-px w-10 bg-[#C89B4B]/60" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#E2BE78]">
                      {scene.label}
                    </span>
                  </div>
                  <h3 className="scene-reveal font-display text-2xl sm:text-4xl font-semibold text-white leading-tight">
                    {scene.title}
                  </h3>
                  <p className="scene-reveal text-sm sm:text-base text-[#FAF7EF]/75 leading-relaxed">
                    {scene.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
