"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  getDefaultDashboardTab,
  normalizeUserRole,
  type UserRole,
} from "@/lib/role-utils";
import {
  LayoutDashboard,
  Calendar,
  CalendarPlus,
  List,
  Users,
  Scissors,
  CreditCard,
  UserCheck,
  LogOut,
  BarChart3,
  Receipt,
  X,
  Printer as PrinterIcon,
  User,
  Clock,
  Banknote,
  History,
  type LucideIcon,
} from "lucide-react";

const ADMIN_ROLES: UserRole[] = ["SUPER_ADMIN", "ADMIN", "RECEPTIONIST", "BRANCH_MANAGER"];
const STAFF_ROLES: UserRole[] = ["STAFF"];

interface SidebarMenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  roles?: UserRole[];
}

interface SidebarMenuSection {
  id: string;
  label: string;
  expandable?: boolean;
  items: SidebarMenuItem[];
}

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

const menuSections: SidebarMenuSection[] = [
  {
    id: "main",
    label: "Main",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ADMIN_ROLES,
      },
      {
        id: "my-schedule",
        label: "My Schedule",
        icon: Clock,
        roles: [...ADMIN_ROLES, ...STAFF_ROLES],
      },
    ],
  },
  {
    id: "appointments",
    label: "Appointments",
    expandable: true,
    items: [
      {
        id: "salon-booking",
        label: "New Booking",
        icon: CalendarPlus,
        roles: ADMIN_ROLES,
      },
      {
        id: "salon-appointments",
        label: "All Appointments",
        icon: List,
        roles: ADMIN_ROLES,
      },
      {
        id: "salon-calendar",
        label: "Staff Calendar",
        icon: Calendar,
        roles: ADMIN_ROLES,
      },
      {
        id: "salon-checkout",
        label: "Checkout & Billing",
        icon: CreditCard,
        roles: ADMIN_ROLES,
      },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    expandable: true,
    items: [
      {
        id: "salon-new-sale",
        label: "New Sale",
        icon: Banknote,
        roles: ADMIN_ROLES,
      },
      {
        id: "salon-sales-history",
        label: "Sales History",
        icon: History,
        roles: ADMIN_ROLES,
      },
    ],
  },
  {
    id: "salon",
    label: "Salon",
    expandable: true,
    items: [
      {
        id: "salon-clients",
        label: "Clients",
        icon: Users,
        roles: ADMIN_ROLES,
      },
      {
        id: "salon-services",
        label: "Services",
        icon: Scissors,
        roles: ADMIN_ROLES,
      },
      {
        id: "employees",
        label: "Staff",
        icon: UserCheck,
        roles: ["SUPER_ADMIN", "ADMIN"],
      },
    ],
  },
  {
    id: "system",
    label: "System",
    expandable: true,
    items: [
      {
        id: "reports",
        label: "Reports",
        icon: BarChart3,
        roles: ["SUPER_ADMIN", "ADMIN"],
      },
      {
        id: "expenses",
        label: "Expenses",
        icon: Receipt,
        roles: ["SUPER_ADMIN", "ADMIN"],
      },
      {
        id: "printer-settings",
        label: "Printer Settings",
        icon: PrinterIcon,
        roles: ADMIN_ROLES,
      },
      {
        id: "profile",
        label: "Profile",
        icon: User,
        roles: ADMIN_ROLES,
      },
    ],
  },
];

const filterMenuSectionsByRole = (role: UserRole | null): SidebarMenuSection[] => {
  if (
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    role === "RECEPTIONIST" ||
    role === "BRANCH_MANAGER"
  ) {
    return menuSections;
  }

  if (!role) {
    return [];
  }

  return menuSections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.roles || item.roles.includes(role)
      ),
    }))
    .filter((section) => section.items.length > 0);
};

const getVisibleTabIds = (sections: SidebarMenuSection[]) =>
  sections.flatMap((section) => section.items.map((item) => item.id));

export function Sidebar({
  activeTab,
  setActiveTab,
  onLogout,
  isOpen = true,
  onClose,
}: SidebarProps) {
  const [expandedSections, setExpandedSections] = useState<string[]>([
    "appointments",
    "sales",
    "salon",
    "system",
  ]);
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    const syncRole = () => {
      setRole(normalizeUserRole(localStorage.getItem("role")));
    };

    syncRole();
    window.addEventListener("storage", syncRole);

    return () => window.removeEventListener("storage", syncRole);
  }, []);

  const filteredMenuSections = filterMenuSectionsByRole(role);

  useEffect(() => {
    const visibleTabIds = getVisibleTabIds(filteredMenuSections);
    if (!visibleTabIds.length || visibleTabIds.includes(activeTab)) {
      return;
    }

    const preferredTab = getDefaultDashboardTab(role);
    setActiveTab(
      visibleTabIds.includes(preferredTab) ? preferredTab : visibleTabIds[0]
    );
  }, [activeTab, filteredMenuSections, role, setActiveTab]);

  const toggleSection = (section: string) => {
    setExpandedSections((prev) =>
      prev.includes(section)
        ? prev.filter((value) => value !== section)
        : [...prev, section]
    );
  };

  const handleMenuClick = (itemId: string) => {
    setActiveTab(itemId);
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
        />
      )}

      <div
        className={`
          fixed inset-y-0 left-0 z-50
          flex w-72 flex-col border-r border-gray-200 bg-white shadow-sm
          transition-transform duration-300 ease-in-out lg:static
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        <div className="absolute right-4 top-4 z-10 lg:hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="border-b border-gray-200 p-6">
          <div className="flex items-center space-x-3">
            <img src="/logo.jpeg" alt="Ace Studios Salon" className="h-10 w-auto rounded" onError={(e) => { (e.target as HTMLImageElement).src = "/logo.png"; }} />
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-tight">Ace Studios Salon</h1>
              <p className="text-sm text-gray-500">Salon POS</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <div className="space-y-6">
            {filteredMenuSections.map((section) => (
              <div key={section.id}>
                {section.expandable ? (
                  <div>
                    <Button
                      variant="ghost"
                      className="mb-2 h-8 w-full justify-between text-xs font-semibold uppercase tracking-wider text-gray-500"
                      onClick={() => toggleSection(section.id)}
                    >
                      {section.label}
                    </Button>
                    {expandedSections.includes(section.id) && (
                      <div className="space-y-1">
                        {section.items.map((item) => {
                          const Icon = item.icon;

                          return (
                            <Button
                              key={item.id}
                              variant={activeTab === item.id ? "default" : "ghost"}
                              className={`w-full justify-start pl-6 ${
                                activeTab === item.id
                                  ? "bg-violet-600 text-white shadow-sm hover:bg-violet-700"
                                  : "text-gray-700 hover:bg-gray-100"
                              }`}
                              onClick={() => handleMenuClick(item.id)}
                            >
                              <Icon className="mr-3 h-4 w-4" />
                              {item.label}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      {section.label}
                    </div>
                    <div className="space-y-1">
                      {section.items.map((item) => {
                        const Icon = item.icon;

                        return (
                          <Button
                            key={item.id}
                            variant={activeTab === item.id ? "default" : "ghost"}
                            className={`w-full justify-start ${
                              activeTab === item.id
                                ? "bg-violet-600 text-white shadow-sm hover:bg-violet-700"
                                : "text-gray-700 hover:bg-gray-100"
                            }`}
                            onClick={() => handleMenuClick(item.id)}
                          >
                            <Icon className="mr-3 h-4 w-4" />
                            {item.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {section.id !== "help" && <Separator className="mt-4" />}
              </div>
            ))}
          </div>
        </nav>

        <div className="border-t border-gray-200 bg-gray-50 p-4">
          <Button
            variant="ghost"
            className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={onLogout}
          >
            <LogOut className="mr-3 h-4 w-4" />
            Logout
          </Button>
        </div>
      </div>
    </>
  );
}
