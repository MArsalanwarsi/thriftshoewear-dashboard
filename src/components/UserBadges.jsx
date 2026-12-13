import * as React from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Minus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * RoleBadge renders a stylized role tag with icon using semantic badge variants.
 */
export function RoleBadge({ role }) {
  const normalized = String(role || "customer").toLowerCase();

  if (normalized === "superadmin") {
    return (
      <Badge variant="accent" className="font-semibold">
        <ShieldAlert className="size-3" />
        Super Admin
      </Badge>
    );
  }

  if (normalized === "admin") {
    return (
      <Badge variant="info" className="font-medium">
        <ShieldCheck className="size-3" />
        Admin
      </Badge>
    );
  }

  return (
    <Badge variant="muted">
      <User className="size-3" />
      Customer
    </Badge>
  );
}

/**
 * AccessStatusBadge renders dashboard access request progression.
 */
export function AccessStatusBadge({ status }) {
  const normalized = String(status || "none").toLowerCase();

  switch (normalized) {
    case "pending":
      return (
        <Badge variant="warning" className="font-medium">
          <Clock className="size-3" />
          Pending Review
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="success" className="font-medium">
          <CheckCircle2 className="size-3" />
          Approved
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="destructive" className="font-medium">
          <XCircle className="size-3" />
          Rejected
        </Badge>
      );
    default:
      return (
        <Badge variant="muted" className="text-muted-foreground">
          <Minus className="size-3" />
          None
        </Badge>
      );
  }
}

/**
 * VerificationBadge renders an accessible email verification indicator.
 */
export function VerificationBadge({ verified }) {
  return verified ? (
    <Badge variant="success" className="font-medium">
      <CheckCircle2 className="size-3" />
      Verified
    </Badge>
  ) : (
    <Badge variant="warning" className="font-medium">
      <Clock className="size-3" />
      Unverified
    </Badge>
  );
}

const PAYMENT_METHOD_STYLES = {
  bank_transfer: {
    label: "Bank Transfer",
    icon: Building2,
    variant: "info",
    className: "",
  },
  easypaisa: {
    label: "Easypaisa",
    icon: Smartphone,
    variant: "success",
    className: "",
  },
  jazzcash: {
    label: "JazzCash",
    icon: Smartphone,
    variant: "outline",
    className:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300",
  },
  sadapay: {
    label: "SadaPay",
    icon: Smartphone,
    variant: "outline",
    className:
      "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900/50 dark:bg-cyan-950/50 dark:text-cyan-300",
  },
  cod: {
    label: "Cash on Delivery",
    icon: Banknote,
    variant: "warning",
    className: "",
  },
  advance_cod: {
    label: "Advance COD",
    icon: Banknote,
    variant: "warning",
    className: "",
  },
  card: {
    label: "Card",
    icon: CreditCard,
    variant: "accent",
    className: "",
  },
  wallet: {
    label: "Wallet",
    icon: Wallet,
    variant: "accent",
    className: "",
  },
  manual: {
    label: "Manual Payment",
    icon: Wallet,
    variant: "muted",
    className: "",
  },
};

/**
 * PaymentMethodBadge displays stylized payment channels with icons.
 */
export function PaymentMethodBadge({ method, className }) {
  const key = String(method || "manual").toLowerCase();
  const config = PAYMENT_METHOD_STYLES[key] || {
    label: String(method || "Manual").replaceAll("_", " "),
    icon: CreditCard,
    variant: "muted",
    className: "",
  };
  const IconComp = config.icon;

  return (
    <Badge variant={config.variant} className={cn("font-medium", config.className, className)}>
      <IconComp className="size-3" />
      {config.label}
    </Badge>
  );
}
