import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseServiceClient,
  isSupabaseConfigured,
} from "@/lib/data/supabase";
import { requireAdminSession } from "@/lib/security/admin-auth";

const ALLOWED_MIME_TYPES = new Set([
  "image/webp",
  "image/avif",
  "image/jpeg",
  "image/png",
]);

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Image uploads to Supabase Storage require live Supabase credentials. In Demonstration Mode, specify local /illustrations/ paths or an external HTTPS image URL.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file upload" }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only WebP, AVIF, JPEG, or PNG images are permitted." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds 5 MB maximum upload size." },
        { status: 400 }
      );
    }

    const service = createSupabaseServiceClient();
    if (!service) {
      return NextResponse.json(
        { error: "SUPABASE_SERVICE_ROLE_KEY missing" },
        { status: 500 }
      );
    }

    const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") || "webp";
    const fileName = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error } = await service.storage
      .from("product-images")
      .upload(fileName, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: pub } = service.storage.from("product-images").getPublicUrl(fileName);
    return NextResponse.json({ url: pub.publicUrl });
  } catch (err) {
    console.error("Storage upload error:", err);
    return NextResponse.json({ error: "Image upload failed" }, { status: 500 });
  }
}
