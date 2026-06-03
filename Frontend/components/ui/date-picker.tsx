"use client";

import { format, isValid, parseISO, startOfDay } from "date-fns";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function parseDateValue(value?: string): Date | undefined {
  if (!value?.trim()) return undefined;
  const parsed = parseISO(value.trim());
  return isValid(parsed) ? parsed : undefined;
}

interface DatePickerProps {
  /** Selected date as Date */
  date?: Date;
  /** Selected date as yyyy-MM-dd string (use with onValueChange) */
  value?: string;
  onDateChange?: (date: Date | undefined) => void;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Earliest selectable day (inclusive) */
  minDate?: Date;
  /** Latest selectable day (inclusive) */
  maxDate?: Date;
}

export function DatePicker({
  date,
  value,
  onDateChange,
  onValueChange,
  placeholder = "Pick a date",
  disabled,
  className,
  minDate,
  maxDate,
}: DatePickerProps) {
  const selected = date ?? parseDateValue(value);

  const handleSelect = (next: Date | undefined) => {
    onDateChange?.(next);
    onValueChange?.(next ? format(next, "yyyy-MM-dd") : "");
  };

  const calendarDisabled =
    minDate || maxDate
      ? {
          ...(minDate ? { before: startOfDay(minDate) } : {}),
          ...(maxDate ? { after: startOfDay(maxDate) } : {}),
        }
      : undefined;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-10 w-full justify-start text-left font-normal",
            !selected && "text-muted-foreground",
            className
          )}
          disabled={disabled}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {selected ? format(selected, "PPP") : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={handleSelect}
          disabled={calendarDisabled}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
