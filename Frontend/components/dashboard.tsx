"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { getDefaultDashboardTab } from "@/lib/role-utils";

import { Reports } from "@/components/reports";
import { Profile } from "@/components/profile";
import { Expenses } from "@/components/expenses";
import { PrinterSettings } from "@/components/printer-settings";
import {
  SalonDashboardHome,
  SalonBooking,
  SalonAppointments,
  SalonCalendar,
  SalonServices,
  SalonClients,
  SalonStaff,
  MySchedule,
  SalonNewSale,
  SalonSalesHistory,
} from "@/components/salon";

interface DashboardProps {
  onLogout: () => void;
}

export function Dashboard({ onLogout }: DashboardProps) {
  const DASHBOARD_TAB_STORAGE_KEY = "dashboard_active_tab";
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window === "undefined") return "dashboard";
    const savedTab = localStorage.getItem(DASHBOARD_TAB_STORAGE_KEY);
    if (savedTab && savedTab.trim()) return savedTab;
    const preferredTab = getDefaultDashboardTab(localStorage.getItem("role"));
    return preferredTab || "dashboard";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (activeTab === "salon-checkout") {
      setActiveTab("salon-appointments");
      return;
    }
    localStorage.setItem(DASHBOARD_TAB_STORAGE_KEY, activeTab);
  }, [activeTab]);

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <SalonDashboardHome onNavigate={setActiveTab} />;
      case "salon-booking":
        return <SalonBooking />;
      case "salon-appointments":
        return <SalonAppointments />;
      case "salon-calendar":
        return <SalonCalendar />;
      case "salon-clients":
        return <SalonClients />;
      case "salon-services":
        return <SalonServices />;
      case "salon-new-sale":
        return <SalonNewSale />;
      case "salon-sales-history":
        return <SalonSalesHistory />;
      case "my-schedule":
        return <MySchedule />;
      case "employees":
        return <SalonStaff />;
      case "reports":
        return <Reports />;
      case "expenses":
        return <Expenses />;
      case "profile":
        return <Profile />;
      case "printer-settings":
        return <PrinterSettings />;
      default:
        return <SalonDashboardHome onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-100">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={onLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:hidden fixed top-4 left-4 z-30">
        <Button
          variant="default"
          size="sm"
          onClick={() => setSidebarOpen(true)}
          className="bg-violet-600 hover:bg-violet-700 shadow-lg"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </div>

      <main className="flex min-h-0 flex-1 flex-col overflow-auto bg-slate-100 pt-16 lg:pt-0">
        {renderContent()}
      </main>
    </div>
  );
}
