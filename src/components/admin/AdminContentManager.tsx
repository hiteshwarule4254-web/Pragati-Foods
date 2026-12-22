"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, FileEdit, RotateCcw, Save } from "lucide-react";
import type { Language, LocalizedSiteContent, WebsiteContentRevision } from "@/lib/data/types";

export function AdminContentManager() {
  const [lang, setLang] = useState<Language>("en");
  const [byLang, setByLang] = useState<Record<Language, LocalizedSiteContent> | null>(null);
  const [revisions, setRevisions] = useState<WebsiteContentRevision[]>([]);
  const [bannerUrl, setBannerUrl] = useState("");
  const [offerBanner, setOfferBanner] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/admin/content");
    if (res.ok) {
      const d = await res.json();
      setByLang(d.websiteContent);
      setRevisions(d.revisions ?? []);
      setBannerUrl(d.businessSettings?.hero_banner_url || "");
      setOfferBanner(d.businessSettings?.offer_banner_en || "");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (!byLang) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#59402D]">
        Loading website content studio...
      </div>
    );
  }

  const current = byLang[lang];

  const updateStory = (field: keyof LocalizedSiteContent["story"], val: string) => {
    setByLang({
      ...byLang,
      [lang]: {
        ...current,
        story: { ...current.story, [field]: val },
      },
    });
  };

  const saveAction = async (action: "save_draft" | "publish") => {
    setMsg(null);
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        language: lang,
        content: current,
        settings: {
          hero_banner_url: bannerUrl,
          offer_banner_en: offerBanner,
        },
        note,
      }),
    });
    if (res.ok) {
      setMsg(
        action === "publish"
          ? "Published cleanly to the live Pragati Foods storefront!"
          : "Draft snapshot saved (not yet live)."
      );
      setNote("");
      await load();
    }
  };

  const rollback = async (revisionId: string) => {
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rollback", revisionId }),
    });
    if (res.ok) {
      setMsg("Rolled back website content to selected snapshot.");
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
            <FileEdit className="w-6 h-6 text-[#D6A746]" />
            Website Content Manager (Draft / Publish / Rollback)
          </h1>
          <p className="text-sm text-[#59402D]">
            Update homepage banners, announcement bar, story, and legal policies across English, Marathi &amp; Hindi.
          </p>
        </div>

        <div className="flex gap-1.5">
          {(["en", "mr", "hi"] as Language[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase cursor-pointer ${
                lang === l ? "bg-[#12392B] text-white" : "bg-white border border-[#12392B]/20"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-bold text-[#12392B]">
            <span>Announcement / Offer Banner</span>
            <input
              value={offerBanner}
              onChange={(e) => setOfferBanner(e.target.value)}
              placeholder="Leave empty for default 15 km delivery notice"
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="space-y-1 text-xs font-bold text-[#12392B]">
            <span>Hero Banner Image URL</span>
            <input
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="space-y-1 text-xs font-bold text-[#12392B]">
            <span>Hero Headline ({lang.toUpperCase()})</span>
            <input
              value={current.hero_headline}
              onChange={(e) =>
                setByLang({ ...byLang, [lang]: { ...current, hero_headline: e.target.value } })
              }
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="space-y-1 text-xs font-bold text-[#12392B]">
            <span>Story Heading ({lang.toUpperCase()})</span>
            <input
              value={current.story.heading}
              onChange={(e) => updateStory("heading", e.target.value)}
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="md:col-span-2 space-y-1 text-xs font-bold text-[#12392B]">
            <span>Our Story Origin Copy ({lang.toUpperCase()})</span>
            <textarea
              rows={3}
              value={current.story.origin_body}
              onChange={(e) => updateStory("origin_body", e.target.value)}
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="md:col-span-2 space-y-1 text-xs font-bold text-[#12392B]">
            <span>Revision Note</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Updated Makar Sankranti announcement"
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => saveAction("save_draft")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#12392B]/25 px-5 py-2.5 text-xs font-bold text-[#12392B] hover:bg-[#F1E9D8] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => saveAction("publish")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#12392B] text-white px-6 py-2.5 text-xs font-bold hover:bg-[#0D2B20] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Publish Live
          </button>
          {msg && <span className="text-xs font-semibold text-emerald-800">{msg}</span>}
        </div>
      </div>

      {/* Revision History & Rollback */}
      <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-3">
        <h2 className="font-display text-lg font-bold text-[#12392B]">
          Content Revisions &amp; Rollback History
        </h2>
        {revisions.length === 0 ? (
          <p className="text-xs text-[#59402D]">No saved revisions yet.</p>
        ) : (
          <div className="divide-y divide-[#12392B]/10 text-xs">
            {revisions.map((rev) => (
              <div key={rev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded bg-[#F1E9D8] px-2 py-0.5 font-bold uppercase text-[#12392B]">
                    {rev.status}
                  </span>{" "}
                  <strong>{rev.language.toUpperCase()}</strong> — {rev.note} ({rev.created_by})
                </div>
                <button
                  type="button"
                  onClick={() => rollback(rev.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#12392B]/20 px-3 py-1 font-bold text-[#12392B] hover:bg-[#F1E9D8] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Rollback
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
