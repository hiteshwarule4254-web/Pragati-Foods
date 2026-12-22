"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  CreditCard,
  FileEdit,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Sun,
  TicketPercent,
  Truck,
  Users,
  X,
} from "lucide-react";
import type { AdminSession } from "@/lib/security/admin-auth";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, exact: false },
  { href: "/admin/products", label: "Products", icon: Package, exact: false },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, exact: false },
  { href: "/admin/customers", label: "Customers", icon: Users, exact: false },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, exact: false },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, exact: false },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/admin/reviews", label: "Reviews", icon: Star, exact: false },
  { href: "/admin/content", label: "Website Content", icon: FileEdit, exact: false },
  { href: "/admin/delivery", label: "Self-Delivery", icon: Truck, exact: false },
  { href: "/admin/complaints", label: "Support Tickets", icon: MessageSquareWarning, exact: false },
  { href: "/admin/staff", label: "Staff & Roles", icon: Users, exact: false },
  { href: "/admin/settings", label: "Business Settings", icon: Settings, exact: false },
  { href: "/admin/activity-logs", label: "Activity Logs", icon: Activity, exact: false },
];

export function AdminSubNav({
  session,
  supabaseUrl,
  supabasePublishableKey,
  unreadNotifications = 0,
}: {
  session: AdminSession;
  supabaseUrl: string;
  supabasePublishableKey: string;
  unreadNotifications?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [liveConnected, setLiveConnected] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const es = new EventSource("/api/events/stream");
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("sync", () => router.refresh());
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [router]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.adminTheme = darkMode ? "dark" : "light";
  }, [darkMode]);

  const handleLogout = async () => {
    if (session.mode === "supabase" && supabaseUrl && supabasePublishableKey) {
      const supabase = createBrowserClient(supabaseUrl, supabasePublishableKey);
      await supabase.auth.signOut();
    } else {
      await fetch("/api/admin/demo-login", { method: "DELETE" });
    }
    router.push("/admin/login");
    router.refresh();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    router.push(`/admin/orders?q=${encodeURIComponent(q)}`);
  };

  const roleBadge = session.staffRole || (session.role === "owner" ? "SUPER_ADMIN" : "MANAGER");

  return (
    <div className={darkMode ? "bg-[#0B1712] text-[#FAF8F2]" : "bg-[#FAF8F2] text-[#20251F]"}>
      {/* Sticky Top Command Bar */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
          darkMode
            ? "bg-[#10241C]/95 border-[#D6A746]/20 text-white"
            : "bg-white/95 border-[#12392B]/12 text-[#12392B]"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Brand & Drawer Toggles */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle admin sidebar"
              className="lg:hidden p-2 rounded-xl hover:bg-black/5 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Collapse navigation strip"
              className="hidden lg:inline-flex p-2 rounded-xl hover:bg-black/5 cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4.5 h-4.5" />
              ) : (
                <PanelLeftClose className="w-4.5 h-4.5" />
              )}
            </button>

            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#12392B] text-[#D6A746] font-display font-bold flex items-center justify-center text-xs shadow-sm">
                PF
              </div>
              <div className="leading-none">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold">
                    Pragati Foods
                  </span>
                  <span className="hidden sm:inline-block rounded-full bg-[#D6A746]/20 border border-[#D6A746]/40 px-2 py-0.5 text-[10px] font-bold text-[#12392B] dark:text-[#D6A746]">
                    {roleBadge}
                  </span>
                </div>
                <span className="text-[10px] opacity-65 block mt-0.5">
                  VIRAT AATA Admin ERP
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Global Search */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search order ID, customer name, or phone..."
              className={`w-full rounded-full pl-9 pr-4 py-1.5 text-xs border focus:outline-none focus:ring-2 focus:ring-[#12392B] ${
                darkMode
                  ? "bg-[#173328] border-white/15 text-white placeholder:text-white/50"
                  : "bg-[#FAF8F2] border-[#12392B]/15 text-[#20251F]"
              }`}
            />
          </form>

          {/* Right: Live Status, Notifications, Theme, Profile Dropdown */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                liveConnected
                  ? "bg-emerald-500/15 text-emerald-700"
                  : "bg-amber-500/15 text-amber-700"
              }`}
            >
              <Radio className="w-3 h-3" />
              {liveConnected ? "LIVE" : "SYNC"}
            </span>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle light/dark mode"
              className="p-2 rounded-full hover:bg-black/5 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#D6A746]" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Centre */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                aria-label="Notification centre"
                className="relative p-2 rounded-full hover:bg-black/5 cursor-pointer"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[#A54F35] text-white text-[10px] font-bold flex items-center justify-center px-1">
                    {unreadNotifications}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white text-[#20251F] border border-[#12392B]/15 shadow-xl p-4 space-y-2 z-50">
                  <p className="text-xs font-bold text-[#12392B]">Notification Centre</p>
                  <p className="text-xs text-[#59402D]">
                    {unreadNotifications > 0
                      ? `${unreadNotifications} new event alert(s) waiting in Orders & Inventory.`
                      : "All caught up. New orders, payments, and low-stock alerts appear here."}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Link
                      href="/admin/orders"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-bold text-[#12392B] underline"
                    >
                      Orders
                    </Link>
                    <Link
                      href="/admin/inventory"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-bold text-[#12392B] underline"
                    >
                      Low Stock
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#12392B] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#0D2B20] cursor-pointer"
              >
                <span className="max-w-[95px] truncate">{session.fullName}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white text-[#20251F] border border-[#12392B]/15 shadow-xl p-3 space-y-2 z-50">
                  <div className="px-2 py-1 border-b border-[#12392B]/10">
                    <p className="text-xs font-bold text-[#12392B]">{session.fullName}</p>
                    <p className="text-[11px] text-[#59402D] truncate">{session.email}</p>
                    <p className="text-[10px] font-bold text-[#40563A] mt-0.5">
                      Role: {roleBadge} ({session.mode.toUpperCase()})
                    </p>
                  </div>
                  <Link
                    href="/admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="block rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-[#FAF8F2]"
                  >
                    Business Settings
                  </Link>
                  <Link
                    href="/admin/activity-logs"
                    onClick={() => setProfileOpen(false)}
                    className="block rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-[#FAF8F2]"
                  >
                    Activity Logs &amp; Security
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left rounded-lg px-2 py-1.5 text-xs font-bold text-[#A54F35] hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Horizontal ERP Module Bar */}
        {!collapsed && (
          <nav
            aria-label="Admin sections"
            className="hidden lg:flex max-w-7xl mx-auto px-4 sm:px-6 flex-wrap items-center gap-1 py-2 border-t border-[#12392B]/10 bg-[#12392B] text-[#FAF8F2]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "bg-[#D6A746] text-[#12392B]"
                      : "text-[#FAF8F2]/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden bg-[#12392B] text-[#FAF8F2] p-4 grid grid-cols-2 gap-2 border-t border-white/10">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    active ? "bg-[#D6A746] text-[#12392B]" : "bg-white/5 text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>
    </div>
  );
}
