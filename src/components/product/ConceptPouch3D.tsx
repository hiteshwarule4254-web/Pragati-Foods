"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";

function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function createFaceTexture(opts: {
  side: "front" | "back";
  brandName: string;
  productName: string;
  packLabel: string;
  ingredients: string;
  storage: string;
  colorHex: string;
}): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext("2d")!;

  // Base warm paper-kraft background tinted gently with pouch color
  ctx.fillStyle = "#F3EBD8";
  ctx.fillRect(0, 0, 512, 768);

  // Top crimp seal band
  ctx.fillStyle = opts.colorHex;
  ctx.fillRect(0, 0, 512, 68);
  ctx.fillStyle = "#D9A441";
  ctx.fillRect(0, 68, 512, 8);

  // Bottom gusset border
  ctx.fillStyle = opts.colorHex;
  ctx.fillRect(0, 720, 512, 48);

  // Label card
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = opts.colorHex;
  ctx.lineWidth = 6;
  ctx.fillRect(44, 128, 424, 520);
  ctx.strokeRect(44, 128, 424, 520);

  if (opts.side === "front") {
    // Emblem circle
    ctx.fillStyle = "#F3E5BE";
    ctx.beginPath();
    ctx.arc(256, 232, 58, 0, Math.PI * 2);
    ctx.fill();

    // Stylized wheat ear inside emblem
    ctx.strokeStyle = "#74513A";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(256, 188);
    ctx.lineTo(256, 276);
    ctx.moveTo(256, 206);
    ctx.lineTo(234, 224);
    ctx.moveTo(256, 206);
    ctx.lineTo(278, 224);
    ctx.moveTo(256, 232);
    ctx.lineTo(232, 250);
    ctx.moveTo(256, 232);
    ctx.lineTo(280, 250);
    ctx.stroke();

    ctx.fillStyle = "#173F2B";
    ctx.font = "bold 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(opts.brandName, 256, 332, 380);

    ctx.fillStyle = "#242820";
    ctx.font = "bold 25px Georgia, sans-serif";
    const words = opts.productName.split(" ");
    const lines: string[] = [];
    let currentLine = "";
    for (const w of words) {
      if ((currentLine + " " + w).trim().length <= 18) {
        currentLine = (currentLine + " " + w).trim();
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = w;
      }
    }
    if (currentLine) lines.push(currentLine);
    lines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, 256, 376 + idx * 32, 380);
    });

    // Weight pill
    ctx.fillStyle = opts.colorHex;
    ctx.fillRect(106, 474, 300, 48);
    ctx.fillStyle = "#FAF7EF";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(opts.packLabel, 256, 506, 280);

    ctx.fillStyle = "#74513A";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("CONCEPT PACKAGING (DEMO)", 256, 580);
    ctx.font = "14px sans-serif";
    ctx.fillText("Subject to final commercial print", 256, 606);
  } else {
    ctx.fillStyle = "#173F2B";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("PRODUCT DECLARATIONS", 70, 180);

    ctx.fillStyle = "#242820";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText("Ingredients:", 70, 228);
    ctx.font = "16px sans-serif";
    ctx.fillText(opts.ingredients.slice(0, 42), 70, 256);

    ctx.font = "bold 17px sans-serif";
    ctx.fillText("Storage:", 70, 312);
    ctx.font = "16px sans-serif";
    ctx.fillText(opts.storage.slice(0, 42), 70, 340);

    ctx.font = "bold 17px sans-serif";
    ctx.fillText("Net Weight:", 70, 396);
    ctx.font = "16px sans-serif";
    ctx.fillText(opts.packLabel, 70, 424);

    ctx.fillStyle = "#74513A";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("BACK VIEW — CONCEPT RENDER", 70, 520);
    ctx.font = "14px sans-serif";
    ctx.fillText("Final FSSAI & MRP labels printed on pack", 70, 548);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function PouchMesh({
  brandName,
  productName,
  packLabel,
  ingredients,
  storage,
  colorHex,
}: {
  brandName: string;
  productName: string;
  packLabel: string;
  ingredients: string;
  storage: string;
  colorHex: string;
}) {
  const frontTex = useMemo(
    () =>
      createFaceTexture({
        side: "front",
        brandName,
        productName,
        packLabel,
        ingredients,
        storage,
        colorHex,
      }),
    [brandName, productName, packLabel, ingredients, storage, colorHex]
  );

  const backTex = useMemo(
    () =>
      createFaceTexture({
        side: "back",
        brandName,
        productName,
        packLabel,
        ingredients,
        storage,
        colorHex,
      }),
    [brandName, productName, packLabel, ingredients, storage, colorHex]
  );

  useEffect(() => {
    return () => {
      frontTex.dispose();
      backTex.dispose();
    };
  }, [frontTex, backTex]);

  return (
    <group position={[0, 0.08, 0]}>
      {/* Main slightly tapered pouch body */}
      <mesh castShadow receiveShadow scale={[1.28, 1.88, 0.46]}>
        <boxGeometry args={[1, 1, 1, 8, 12, 4]} />
        <meshStandardMaterial color={colorHex} roughness={0.62} metalness={0.05} />
      </mesh>

      {/* Top heat-seal crimp strip */}
      <mesh position={[0, 0.99, 0]} castShadow>
        <boxGeometry args={[1.28, 0.11, 0.06]} />
        <meshStandardMaterial color={colorHex} roughness={0.5} />
      </mesh>

      {/* Front printed label plane */}
      <mesh position={[0, 0, 0.236]} castShadow>
        <planeGeometry args={[1.22, 1.8]} />
        <meshStandardMaterial map={frontTex} roughness={0.55} />
      </mesh>

      {/* Back printed label plane */}
      <mesh position={[0, 0, -0.236]} rotation={[0, Math.PI, 0]} castShadow>
        <planeGeometry args={[1.22, 1.8]} />
        <meshStandardMaterial map={backTex} roughness={0.55} />
      </mesh>
    </group>
  );
}

const COLOR_SWATCHES = [
  { hex: "#173F2B", label: "Forest Green" },
  { hex: "#456B3A", label: "Agricultural Green" },
  { hex: "#D9A441", label: "Wheat Gold" },
  { hex: "#74513A", label: "Earth Kraft" },
];

export default function ConceptPouch3D({
  brandName,
  productName,
  packLabel,
  ingredients,
  storage,
  defaultColorHex,
  fallbackImageUrl,
  rotateHint,
  pouchColorsLabel,
  fallbackNote,
}: {
  brandName: string;
  productName: string;
  packLabel: string;
  ingredients: string;
  storage: string;
  defaultColorHex: string;
  fallbackImageUrl: string;
  rotateHint: string;
  pouchColorsLabel: string;
  fallbackNote: string;
}) {
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  const [colorHex, setColorHex] = useState(defaultColorHex || "#173F2B");
  const [fullscreen, setFullscreen] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWebglReady(supportsWebGL());
  }, []);

  useEffect(() => {
    setColorHex(defaultColorHex || "#173F2B");
  }, [defaultColorHex]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen((f) => !f);
    }
  };

  if (webglReady === false) {
    return (
      <div className="rounded-2xl bg-ivory border border-earth/20 p-4 text-center space-y-2">
        <img
          src={fallbackImageUrl}
          alt={productName}
          className="w-full max-h-80 object-contain mx-auto"
        />
        <p className="text-xs text-ink-muted">{fallbackNote}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`rounded-2xl bg-gradient-to-b from-ivory to-ivory-muted border border-earth/20 overflow-hidden ${
        fullscreen ? "fixed inset-0 z-50 rounded-none flex flex-col" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white/90 border-b border-earth/15 text-xs">
        <span className="font-semibold text-earth">{rotateHint}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewKey((k) => k + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-earth/20 px-2.5 py-1 font-semibold text-forest hover:bg-ivory cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen 3D viewer"
            className="inline-flex items-center gap-1 rounded-lg border border-earth/20 px-2.5 py-1 font-semibold text-forest hover:bg-ivory cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className={fullscreen ? "flex-1 w-full" : "h-80 sm:h-96 w-full"}>
        {webglReady && (
          <Canvas
            key={viewKey}
            shadows
            dpr={[1, 2]}
            camera={{ position: [0.4, 0.2, 3.6], fov: 38 }}
          >
            <ambientLight intensity={0.85} />
            <directionalLight
              position={[3, 5, 4]}
              intensity={1.25}
              castShadow
              shadow-mapSize-width={512}
              shadow-mapSize-height={512}
            />
            <directionalLight position={[-3, 2, -3]} intensity={0.55} />

            <PouchMesh
              brandName={brandName}
              productName={productName}
              packLabel={packLabel}
              ingredients={ingredients}
              storage={storage}
              colorHex={colorHex}
            />

            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -0.96, 0]}
              receiveShadow
            >
              <planeGeometry args={[8, 8]} />
              <shadowMaterial opacity={0.18} />
            </mesh>

            <OrbitControls
              enablePan={false}
              minDistance={2.2}
              maxDistance={5.5}
            />
          </Canvas>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white/90 border-t border-earth/15 text-xs">
        <span className="font-semibold text-charcoal">{pouchColorsLabel}:</span>
        <div className="flex items-center gap-2">
          {COLOR_SWATCHES.map((s) => (
            <button
              key={s.hex}
              type="button"
              onClick={() => setColorHex(s.hex)}
              title={s.label}
              aria-label={s.label}
              style={{ backgroundColor: s.hex }}
              className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                colorHex === s.hex ? "border-charcoal scale-110" : "border-white"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
