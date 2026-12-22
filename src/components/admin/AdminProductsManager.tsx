"use client";

import React, { useState } from "react";
import { Package, Plus, Save } from "lucide-react";
import type { Category, ProductWithDetails } from "@/lib/data/types";
import { formatINR } from "@/lib/utils/format";

export function AdminProductsManager({
  initialProducts,
  categories,
}: {
  initialProducts: ProductWithDetails[];
  categories: Category[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [msg, setMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newProd, setNewProd] = useState({
    category_id: categories[0]?.id || "",
    name_en: "",
    name_mr: "",
    short_desc_en: "",
    ingredients_en: "",
    shelf_life_en: "",
    storage_instructions_en: "Store in a cool, dry, airtight container.",
    seo_title: "",
    tax_rate_percent: "0",
    sku: "",
    pack_label_en: "5 kg Pack",
    weight_grams: "5000",
    mrp_rupees: "280",
    selling_rupees: "250",
    cost_rupees: "175",
    stock_qty: "40",
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_id: newProd.category_id,
        name_en: newProd.name_en,
        name_mr: newProd.name_mr || newProd.name_en,
        name_hi: newProd.name_en,
        short_desc_en: newProd.short_desc_en,
        ingredients_en: newProd.ingredients_en,
        shelf_life_en: newProd.shelf_life_en,
        storage_instructions_en: newProd.storage_instructions_en,
        seo_title: newProd.seo_title || newProd.name_en,
        tax_rate_percent: Number(newProd.tax_rate_percent || 0),
        variants: [
          {
            sku: newProd.sku || `PF-${Date.now().toString().slice(-5)}`,
            pack_label_en: newProd.pack_label_en,
            pack_label_mr: newProd.pack_label_en,
            pack_label_hi: newProd.pack_label_en,
            weight_grams: Number(newProd.weight_grams),
            mrp_paise: Math.round(Number(newProd.mrp_rupees) * 100),
            selling_price_paise: Math.round(Number(newProd.selling_rupees) * 100),
            manufacturing_cost_paise: Math.round(Number(newProd.cost_rupees) * 100),
            stock_qty: Number(newProd.stock_qty),
          },
        ],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "Failed to add product.");
      return;
    }
    setMsg(`Product "${newProd.name_en}" created & synced!`);
    if (d.product) setProducts([d.product, ...products]);
  };

  const togglePublished = async (p: ProductWithDetails) => {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, is_published: !p.is_published }),
    });
    if (res.ok) {
      setProducts(products.map((x) => (x.id === p.id ? { ...x, is_published: !x.is_published } : x)));
    }
  };

  const toggleFeatured = async (p: ProductWithDetails) => {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, is_featured: !p.is_featured }),
    });
    if (res.ok) {
      setProducts(products.map((x) => (x.id === p.id ? { ...x, is_featured: !x.is_featured } : x)));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
          <Package className="w-6 h-6 text-[#D6A746]" />
          VIRAT AATA Product &amp; Variant Catalogue
        </h1>
        <p className="text-sm text-[#59402D]">
          Add, edit, archive, and publish flour products across 1 kg, 5 kg, 10 kg, and 25 kg pack variants with instant storefront sync.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="sm:col-span-2 lg:col-span-4 text-xs font-bold uppercase text-[#40563A] flex items-center gap-1.5">
          <Plus className="w-4 h-4" />
          Add New Product
        </div>
        <select
          value={newProd.category_id}
          onChange={(e) => setNewProd({ ...newProd, category_id: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name_en}
            </option>
          ))}
        </select>
        <input
          required
          placeholder="Product Name (e.g. VIRAT Jowar Aata)"
          value={newProd.name_en}
          onChange={(e) => setNewProd({ ...newProd, name_en: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="Marathi Name (e.g. विराट ज्वारी आटा)"
          value={newProd.name_mr}
          onChange={(e) => setNewProd({ ...newProd, name_mr: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="SKU (e.g. VA-JWR-5KG)"
          value={newProd.sku}
          onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-mono"
        />
        <input
          placeholder="Pack Size (e.g. 5 kg Pack)"
          value={newProd.pack_label_en}
          onChange={(e) => setNewProd({ ...newProd, pack_label_en: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          placeholder="MRP (INR)"
          value={newProd.mrp_rupees}
          onChange={(e) => setNewProd({ ...newProd, mrp_rupees: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          placeholder="Selling Price (INR)"
          value={newProd.selling_rupees}
          onChange={(e) => setNewProd({ ...newProd, selling_rupees: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          placeholder="Mfg Cost (INR)"
          value={newProd.cost_rupees}
          onChange={(e) => setNewProd({ ...newProd, cost_rupees: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="Ingredients"
          value={newProd.ingredients_en}
          onChange={(e) => setNewProd({ ...newProd, ingredients_en: e.target.value })}
          className="sm:col-span-2 rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="Verified Shelf Life (e.g. 90 days)"
          value={newProd.shelf_life_en}
          onChange={(e) => setNewProd({ ...newProd, shelf_life_en: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          placeholder="Initial Stock Qty"
          value={newProd.stock_qty}
          onChange={(e) => setNewProd({ ...newProd, stock_qty: e.target.value })}
          className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="sm:col-span-2 lg:col-span-4 rounded-full bg-[#12392B] text-white py-2.5 text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Save &amp; Publish Product
        </button>
        {msg && <p className="sm:col-span-2 lg:col-span-4 text-xs font-semibold text-emerald-800">{msg}</p>}
      </form>

      <div className="space-y-3">
        {products.map((p) => (
          <article
            key={p.id}
            className="rounded-2xl bg-white border border-[#12392B]/15 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <p className="font-display text-lg font-bold text-[#12392B]">{p.name_en}</p>
              <p className="text-xs text-[#59402D]">
                Variants:{" "}
                {p.variants
                  .map((v) => `${v.pack_label_en} @ ${formatINR(v.selling_price_paise)} (${v.stock_qty - v.reserved_qty} avail)`)
                  .join(" • ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleFeatured(p)}
                className={`rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                  p.is_featured ? "bg-[#D6A746] text-[#12392B]" : "bg-[#FAF8F2] border border-[#12392B]/20"
                }`}
              >
                {p.is_featured ? "Featured" : "Set Featured"}
              </button>
              <button
                type="button"
                onClick={() => togglePublished(p)}
                className={`rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                  p.is_published ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-600"
                }`}
              >
                {p.is_published ? "Published" : "Disabled / Archived"}
              </button>
              <button
                type="button"
                onClick={() => setEditingId(editingId === p.id ? null : p.id)}
                className="rounded-full border border-[#12392B]/25 px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Inspect Details
              </button>
            </div>
            {editingId === p.id && (
              <div className="w-full pt-3 border-t border-[#12392B]/10 text-xs text-[#59402D] space-y-1">
                <p><strong>Slug:</strong> /products/{p.slug}</p>
                <p><strong>Ingredients:</strong> {p.ingredients_en}</p>
                <p><strong>Storage:</strong> {p.storage_instructions_en}</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
