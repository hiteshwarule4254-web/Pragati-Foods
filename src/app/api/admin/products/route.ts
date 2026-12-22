import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import {
  getBusinessSettings,
  getProducts,
  upsertProductAdmin,
  upsertVariantAdmin,
} from "@/lib/data/repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import {
  productUpsertSchema,
  variantUpsertSchema,
} from "@/lib/security/validation";
import { detectForbiddenClaims } from "@/lib/utils/compliance-guard";
import { availableVariantStock, sanitizeCsvCell } from "@/lib/utils/format";

export async function GET(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const products = await getProducts({ includeUnpublished: true });
    if (request.nextUrl.searchParams.get("format") === "csv") {
      const headers = [
        "Product Slug",
        "Product Name (EN)",
        "Published",
        "SKU",
        "Pack Size",
        "Weight (g)",
        "MRP (INR)",
        "Selling Price (INR)",
        "Physical Stock",
        "Reserved Stock",
        "Available Stock",
        "Low Stock Threshold",
        "Active",
      ];

      const rows: Array<Array<string | number | boolean>> = [];
      for (const p of products) {
        for (const v of p.variants) {
          rows.push([
            p.slug,
            p.name_en,
            p.is_published,
            v.sku,
            v.pack_label_en,
            v.weight_grams,
            (v.mrp_paise / 100).toFixed(2),
            (v.selling_price_paise / 100).toFixed(2),
            v.stock_qty,
            v.reserved_qty,
            availableVariantStock(v),
            v.low_stock_threshold,
            v.is_active,
          ]);
        }
      }

      const csv = [
        headers.map(sanitizeCsvCell).join(","),
        ...rows.map((r) => r.map(sanitizeCsvCell).join(",")),
      ].join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="inventory-export-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({ products });
  } catch (err) {
    console.error("Admin products GET error:", err);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { kind?: "product" | "variant"; data?: unknown };
    const settings = await getBusinessSettings();

    if (body.kind === "variant") {
      const parsed = variantUpsertSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid variant fields" },
          { status: 400 }
        );
      }
      if (
        parsed.data.mrp_paise > 0 &&
        parsed.data.selling_price_paise > parsed.data.mrp_paise
      ) {
        return NextResponse.json(
          { error: "Selling price cannot exceed MRP." },
          { status: 400 }
        );
      }
      const res = await upsertVariantAdmin(parsed.data);
      metric("admin.variant_saved", 1, { outcome: "success" });
      return NextResponse.json({ ok: true, id: res.id });
    }

    const parsed = productUpsertSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product fields" },
        { status: 400 }
      );
    }

    const violations = detectForbiddenClaims(
      {
        name_en: parsed.data.name_en,
        short_desc_en: parsed.data.short_desc_en,
        description_en: parsed.data.description_en,
        ingredients_en: parsed.data.ingredients_en,
      },
      settings.feature_organic_certified
    );

    if (violations.length > 0) {
      return NextResponse.json(
        {
          error: `Compliance check blocked unverified claim "${violations[0].phrase}" in ${violations[0].field} while organic certification is pending.`,
        },
        { status: 400 }
      );
    }

    const res = await upsertProductAdmin(parsed.data);
    metric("admin.product_saved", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, id: res.id });
  } catch (err) {
    console.error("Admin products POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save item" },
      { status: 400 }
    );
  }
}
