import type { Metadata } from "next";
import React from "react";
import { DeliveryStaffClient } from "@/components/delivery/DeliveryStaffClient";
import { getAdminSession } from "@/lib/security/admin-auth";
import { getWorkerSession } from "@/lib/security/worker-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "VIRAT AATA — Delivery Worker Portal",
  robots: { index: false, follow: false },
};

export default async function DeliveryStaffPage() {
  const [adminSession, workerSession] = await Promise.all([
    getAdminSession(),
    getWorkerSession(),
  ]);
  return (
    <DeliveryStaffClient
      isAdmin={Boolean(adminSession)}
      initialWorker={
        workerSession
          ? {
              staffCode: workerSession.staffCode,
              fullName: workerSession.fullName,
              email: workerSession.email,
            }
          : null
      }
    />
  );
}
