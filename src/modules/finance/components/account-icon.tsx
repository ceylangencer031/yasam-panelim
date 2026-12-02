import {
  Wallet,
  Landmark,
  CreditCard,
  PiggyBank,
  User,
  Star,
} from "lucide-react";
import type { AccountIconKey } from "@/modules/finance/accounts-types";

export function AccountIconBadge({
  icon,
  color,
  isFavorite = false,
  size = "md",
}: {
  icon: AccountIconKey;
  color: string;
  isFavorite?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const boxClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-10 w-10 rounded-xl";
  const iconClass =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";

  const IconComp =
    icon === "landmark"
      ? Landmark
      : icon === "credit-card"
        ? CreditCard
        : icon === "piggy-bank"
          ? PiggyBank
          : icon === "user"
            ? User
            : Wallet;

  return (
    <div className="relative shrink-0">
      <div
        className={`flex items-center justify-center ${boxClass}`}
        style={{ backgroundColor: `${color}22`, color }}
      >
        <IconComp className={iconClass} />
      </div>
      {isFavorite && (
        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-surface)] ring-1 ring-[var(--border-default)]">
          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
        </span>
      )}
    </div>
  );
}
