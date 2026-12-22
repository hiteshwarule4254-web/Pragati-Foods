import type { Metadata } from "next";
import { CustomerAccountClient } from "@/components/storefront/CustomerAccountClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account & Previous Orders",
  robots: { index: false, follow: false },
};

export default function CustomerAccountPage() {
  return <CustomerAccountClient />;
}
