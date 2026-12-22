import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { submitCustomerReview } from "@/lib/data/repository";
import {
  checkRateLimit,
  getClientIdentifier,
  isHoneypotTriggered,
} from "@/lib/security/rate-limit";
import { reviewCreateSchema } from "@/lib/security/validation";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const clientIp = getClientIdentifier(request);
  const limit = checkRateLimit(`reviews:${clientIp}`, 6, 60_000);
  if (!limit.allowed) {
    metric("reviews.submitted", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many feedback submissions. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      metric("reviews.submitted", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid feedback details." },
        { status: 400 }
      );
    }

    if (isHoneypotTriggered(parsed.data.websiteHoneypot)) {
      metric("reviews.submitted", 1, { outcome: "spam_blocked" });
      return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
    }

    const res = await submitCustomerReview({
      productId: parsed.data.productId ?? null,
      reviewerName: parsed.data.reviewerName,
      reviewerLocation: parsed.data.reviewerLocation,
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
      language: parsed.data.language,
    });

    metric("reviews.submitted", 1, { outcome: "pending_moderation" });
    return NextResponse.json(
      {
        ok: true,
        id: res.id,
        status: res.status,
        message: "Thank you. Genuine feedback is published after owner review.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Review submission error:", err);
    metric("reviews.submitted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Unable to record feedback right now." },
      { status: 500 }
    );
  } finally {
    metric("reviews.duration_ms", performance.now() - startedAt);
  }
}
