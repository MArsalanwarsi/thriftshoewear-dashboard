"use client";

import { RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/**
 * SearchInput renders a consistent search box with clear icon built on InputGroup.
 */
export function SearchInput({
  value = "",
  onChange,
  placeholder = "Search...",
  ariaLabel,
  className,
  inputClassName,
}) {
  return (
    <InputGroup className={cn("h-9 w-full", className)}>
      <InputGroupAddon align="inline-start">
        <Search className="size-4 text-muted-foreground" />
      </InputGroupAddon>
      <InputGroupInput
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={cn("text-sm", inputClassName)}
      />
      {Boolean(value) && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={() => onChange?.("")}
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/**
 * ArchivedSwitch renders the consistent "Show Archived" toggle for soft-deletable admin resources.
 */
export function ArchivedSwitch({
  id = "show-archived-toggle",
  checked = false,
  onCheckedChange,
  label = "Show Archived",
  className,
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label
        htmlFor={id}
        className="cursor-pointer text-xs text-muted-foreground whitespace-nowrap"
      >
        {label}
      </Label>
    </div>
  );
}

/**
 * AdminFilterBar unifies list toolbars (standalone card, two-row card, card header, or cardless strip).
 */
export function AdminFilterBar({
  variant = "standalone",
  tabsSlot,
  searchProps,
  filtersSlot,
  onReset,
  hasActiveFilters = false,
  resetLabel = "Reset",
  className,
}) {
  const barContent = (
    <div className="flex flex-wrap items-center gap-3">
      {searchProps && (
        <div className={cn("w-full sm:w-72", searchProps.wrapperClassName)}>
          <SearchInput {...searchProps} />
        </div>
      )}
      {filtersSlot}
      {onReset && hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="h-9 gap-1.5 text-xs"
        >
          <RotateCcw className="size-3.5" />
          {resetLabel}
        </Button>
      )}
    </div>
  );

  if (variant === "cardless") {
    return (
      <div
        className={cn(
          "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
          className,
        )}
      >
        {tabsSlot}
        {barContent}
      </div>
    );
  }

  if (variant === "two-row") {
    return (
      <Card className={cn("shadow-xs", className)}>
        <CardHeader className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
          {tabsSlot}
          {searchProps && (
            <div className={cn("w-full sm:w-72", searchProps.wrapperClassName)}>
              <SearchInput {...searchProps} />
            </div>
          )}
        </CardHeader>
        {(filtersSlot || onReset) && (
          <CardContent className="flex flex-wrap items-center gap-3 pt-4">
            {filtersSlot}
            {onReset && hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReset}
                className="h-9 gap-1.5 text-xs"
              >
                <RotateCcw className="size-3.5" />
                {resetLabel}
              </Button>
            )}
          </CardContent>
        )}
      </Card>
    );
  }

  if (variant === "merged-header") {
    return (
      <div className={cn("flex flex-col gap-3", className)}>
        {tabsSlot && <div>{tabsSlot}</div>}
        {barContent}
      </div>
    );
  }

  return (
    <Card className={cn("shadow-xs", className)}>
      <CardContent className="flex flex-col gap-3 p-4">
        {tabsSlot}
        {barContent}
      </CardContent>
    </Card>
  );
}

export default AdminFilterBar;
