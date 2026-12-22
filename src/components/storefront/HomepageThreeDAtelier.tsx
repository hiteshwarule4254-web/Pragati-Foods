"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Box, Eye, RotateCw } from "lucide-react";

const ConceptPouch3D = dynamic(() => import("@/components/product/ConceptPouch3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[380px] rounded-3xl bg-[#EDE5D6] flex items-center justify-center text-xs font-semibold text-[#59402D]">
      Loading interactive 3D studio viewer...
    </div>
  ),
});

const PACK_SWATCHES = [
  { label: "Whole Wheat (Cream)", color: "#E8DEC6", title: "Whole Wheat Atta", weight: "5 kg" },
  { label: "Multigrain (Forest)", color: "#173F2B", title: "Multigrain Atta", weight: "5 kg" },
  { label: "Jowar (Kraft)", color: "#B89364", title: "Jowar Flour", weight: "1 kg" },
  { label: "Bajra (Terracotta)", color: "#A74D32", title: "Bajra Flour", weight: "1 kg" },
];

export function HomepageThreeDAtelier({ brandName }: { brandName: string }) {
  const [show3D, setShow3D] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const active = PACK_SWATCHES[activeIdx];

  return (
    <section className="bg-[#F2EBDD] py-20 sm:py-24 border-y border-[#59402D]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#697451]">
            Concept Packaging Atelier
          </p>
          <h2 className="editorial-section-title font-display font-semibold text-[#102A20]">
            Inspect Every Pack in 360°.
          </h2>
          <p className="text-sm sm:text-base text-[#59402D] leading-relaxed">
            Explore our matte kraft stand-up pouch concepts interactively. Rotate, zoom, and switch grain variants — or stay on high-resolution studio photography for lightweight browsing.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {PACK_SWATCHES.map((sw, idx) => (
              <button
                key={sw.label}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                  idx === activeIdx
                    ? "bg-[#173F2B] text-white border-[#173F2B]"
                    : "bg-[#FAF7EF] text-[#242621] border-[#59402D]/20 hover:border-[#173F2B]"
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-black/15"
                  style={{ backgroundColor: sw.color }}
                />
                {sw.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShow3D(!show3D)}
              className="inline-flex items-center gap-2 rounded-full bg-[#173F2B] text-white px-6 py-3 text-xs font-bold hover:bg-[#102A20] transition cursor-pointer"
            >
              {show3D ? <Eye className="w-4 h-4" /> : <Box className="w-4 h-4" />}
              {show3D ? "View Studio Photo" : "Launch 3D Viewer"}
            </button>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#59402D]">
              <RotateCw className="w-3.5 h-3.5" />
              On-demand WebGL • Zero impact on page speed
            </span>
          </div>

          <p className="text-[11px] text-[#59402D]/80 border-l-2 border-[#C89B4B] pl-3">
            Illustrative Concept Render: Final commercial printed packaging artwork is being finalized in Stage 2.
          </p>
        </div>

        <div className="lg:col-span-7">
          {show3D ? (
            <div className="rounded-[32px] overflow-hidden bg-white border border-[#59402D]/15 shadow-lg p-3">
              <ConceptPouch3D
                brandName={brandName}
                productName={active.title}
                packLabel={active.weight}
                ingredients="Cleaned whole grain flour (verify final batch declarations before launch)."
                storage="Store in a cool, dry, airtight container away from moisture."
                defaultColorHex={active.color}
                fallbackImageUrl="/images/brand/07-packaging-trio.jpg"
                rotateHint="Drag or swipe to rotate • Pinch/scroll to zoom"
                pouchColorsLabel="Concept Finish"
                fallbackNote="Illustrative studio concept fallback"
              />
            </div>
          ) : (
            <div className="relative rounded-[32px] overflow-hidden border border-[#59402D]/15 shadow-xl">
              <img
                src="/images/brand/07-packaging-trio.jpg"
                alt="VIRAT AATA matte kraft pouch trio concept on sandstone plinth"
                loading="lazy"
                className="w-full aspect-[16/10] object-cover"
              />
              <button
                type="button"
                onClick={() => setShow3D(true)}
                className="absolute bottom-5 right-5 inline-flex items-center gap-2 rounded-full bg-[#102A20]/90 backdrop-blur-sm text-[#FAF7EF] px-5 py-2.5 text-xs font-bold border border-[#C89B4B]/50 hover:bg-[#173F2B] transition cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#E2BE78]" />
                Rotate in 3D
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
