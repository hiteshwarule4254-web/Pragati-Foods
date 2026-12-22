import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { submitEnquiry } from "@/lib/data/repository";
import {
  checkRateLimit,
  getClientIdentifier,
  isHoneypotTriggered,
} from "@/lib/security/rate-limit";
import { enquiryCreateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const clientIp = getClientIdentifier(request);
  const limit = checkRateLimit(`enquiries:${clientIp}`, 10, 60_000);
  if (!limit.allowed) {
    metric("enquiries.created", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many enquiries. Please wait a minute before retrying." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = enquiryCreateSchema.safeParse(body);
    if (!parsed.success) {
      metric("enquiries.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid enquiry fields." },
        { status: 400 }
      );
    }

    if (isHoneypotTriggered(parsed.data.websiteHoneypot)) {
      metric("enquiries.created", 1, { outcome: "spam_blocked" });
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }

    const res = await submitEnquiry({
      enquiryType: parsed.data.enquiryType,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email,
      district: parsed.data.district,
      taluka: parsed.data.taluka,
      villageOrTown: parsed.data.villageOrTown,
      pincode: parsed.data.pincode,
      businessOrHousehold: parsed.data.businessOrHousehold,
      productInterest: parsed.data.productInterest,
      message: parsed.data.message,
    });

    metric("enquiries.created", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, id: res.id }, { status: 201 });
  } catch (err) {
    console.error("Enquiry submission error:", err);
    metric("enquiries.created", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Unable to submit enquiry right now." },
      { status: 500 }
    );
  } finally {
    metric("enquiries.duration_ms", performance.now() - startedAt);
  }
}
