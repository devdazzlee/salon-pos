"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  useSalonClients,
  type SalonClientOption,
} from "@/hooks/use-salon-clients";

function clientPhone(c: SalonClientOption) {
  return c.phone_number || c.mobile_number || "";
}

function clientSearchValue(c: SalonClientOption) {
  return [c.name, c.phone_number, c.mobile_number, c.email]
    .filter(Boolean)
    .join(" ");
}

export interface ClientSearchComboboxProps {
  label?: string;
  placeholder?: string;
  selectedId?: string;
  selectedName?: string;
  selectedPhone?: string;
  onSelect: (client: SalonClientOption) => void;
  /** Bump after creating a client so the list reloads */
  refreshToken?: number;
  disabled?: boolean;
}

export function ClientSearchCombobox({
  label = "Search client",
  placeholder = "Select or search client...",
  selectedId,
  selectedName,
  selectedPhone,
  onSelect,
  refreshToken = 0,
  disabled,
}: ClientSearchComboboxProps) {
  const [open, setOpen] = useState(false);
  const { clients, loading } = useSalonClients(refreshToken);

  const displayLabel = selectedName
    ? `${selectedName}${selectedPhone ? ` · ${selectedPhone}` : ""}`
    : placeholder;

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "w-full h-10 justify-between gap-2 px-3 font-normal",
              !selectedName && "text-muted-foreground"
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Search className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="truncate text-left">{displayLabel}</span>
            </span>
            {loading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
        >
          <Command shouldFilter>
            <CommandInput placeholder="Search by name, phone, or email..." />
            <CommandList className="max-h-64">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-gray-500">
                  <LoadingSpinner size="sm" />
                  Loading clients...
                </div>
              ) : (
                <>
                  <CommandEmpty>No client found.</CommandEmpty>
                  <CommandGroup>
                    {clients.map((c) => (
                      <CommandItem
                        key={c.id}
                        value={clientSearchValue(c)}
                        onSelect={() => {
                          onSelect(c);
                          setOpen(false);
                        }}
                        className="cursor-pointer"
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4 shrink-0",
                            selectedId === c.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <div className="flex min-w-0 flex-col">
                          <span className="font-medium truncate">
                            {c.name || "Unnamed"}
                          </span>
                          {(clientPhone(c) || c.email) && (
                            <span className="text-xs text-muted-foreground truncate">
                              {[clientPhone(c), c.email].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!loading && clients.length === 0 && (
        <p className="text-sm text-gray-500 px-1">
          No clients yet. Add one below or from the Clients page.
        </p>
      )}
    </div>
  );
}
