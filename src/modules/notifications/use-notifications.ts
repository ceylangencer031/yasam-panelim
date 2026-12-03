"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppData } from "@/core/store/app-data-provider";
import { getBillingCycleRange } from "@/modules/finance/accounts-types";
import { getCreditCardReminderInfo } from "@/modules/finance/credit-card-reminders";
import {
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";
import { getShiftDisplayMeta } from "@/modules/shifts/data";

export type NotificationCategory =
  | "credit_card"
  | "installment"
  | "budget"
  | "todo"
  | "shift";
export type NotificationSeverity = "urgent" | "warning" | "info";

export interface AppNotificationItem {
  id: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  description: string;
  href: string;
  dateLabel?: string;
}

export interface NotificationPrefs {
  creditCards: boolean;
  installments: boolean;
  budgets: boolean;
  todos: boolean;
  shifts: boolean;
}

const PREFS_KEY = "yonetim_notification_prefs_v1";
const DISMISSED_KEY = "yonetim_dismissed_notifications_v1";
const LAST_PUSH_KEY = "yonetim_last_push_date_v1";

const DEFAULT_PREFS: NotificationPrefs = {
  creditCards: true,
  installments: true,
  budgets: true,
  todos: true,
  shifts: true,
};

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function triggerBrowserNotification(params: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.active) {
        reg.active.postMessage({
          type: "SHOW_NOTIFICATION",
          title: params.title,
          body: params.body,
          url: params.url || "/panel",
          tag: params.tag || "yonetim-alert",
        });
        return true;
      }
    }
    new Notification(params.title, {
      body: params.body,
      icon: "/icons/icon-192.png",
      tag: params.tag || "yonetim-alert",
    });
    return true;
  } catch {
    return false;
  }
}

const PUSH_SUB_KEY = "yonetim_web_push_sub_v1";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useNotifications() {
  const {
    accounts,
    installmentPlans,
    personDebts,
    budgets,
    transactions,
    categories,
    todos,
    shiftSchedules,
    shiftSettings,
    currency,
    cycleStartDay,
    visibleModules,
  } = useAppData();

  const [prefs, setPrefs] = useState<NotificationPrefs>(() => {
    if (typeof window === "undefined") return DEFAULT_PREFS;
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_PREFS;
  });

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(DISMISSED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });

  const updatePrefs = useCallback((patch: Partial<NotificationPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev.slice(-80), id];
      try {
        window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearAllNotifications = useCallback((ids: string[]) => {
    setDismissedIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-100);
      try {
        window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    });
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return "unsupported" as const;
    }
    const res = await Notification.requestPermission();
    setPermission(res);
    return res;
  }, []);

  const allNotifications = useMemo<AppNotificationItem[]>(() => {
    const items: AppNotificationItem[] = [];
    const today = getTodayIsoDate();
    const weekLater = addDaysIso(today, 7);

    // 0. Kredi kartı hesap kesim ve son ödeme hatırlatmaları
    if (prefs.creditCards && visibleModules.finance !== false) {
      for (const acc of accounts) {
        if (acc.account_type !== "credit_card") continue;
        const info = getCreditCardReminderInfo(acc, today);
        if (!info) continue;

        if (info.remainingDebt > 0 && info.daysUntilDue <= 7) {
          const isUrgent = info.daysUntilDue <= 2;
          const duePrefix =
            info.daysUntilDue === 0
              ? `Bugün Son Ödeme: ${acc.name}`
              : info.daysUntilDue === 1
                ? `Yarın Son Ödeme: ${acc.name}`
                : `${acc.name} — Son Ödemeye ${info.daysUntilDue} Gün`;

          const desc =
            info.paymentStatus === "min_covered"
              ? `Asgari karşılandı · Tam ödeme kalan: ${formatCurrency(info.fullPaymentAmount, currency)} (${formatDateTr(info.nextDueIso)})`
              : `Asgari (%${info.minRatePct}): ${formatCurrency(info.minimumPaymentAmount, currency)} · Tam: ${formatCurrency(info.fullPaymentAmount, currency)} (${formatDateTr(info.nextDueIso)})`;

          items.push({
            id: `cc-due-${acc.id}-${info.nextDueIso}`,
            category: "credit_card",
            severity: isUrgent ? "urgent" : "warning",
            title: duePrefix,
            description: desc,
            href: `/finans/hesap/${acc.id}`,
            dateLabel: formatDateTr(info.nextDueIso),
          });
        }

        if (info.daysUntilStatement <= 3) {
          const stmtTitle =
            info.daysUntilStatement === 0
              ? `Bugün Hesap Kesimi: ${acc.name}`
              : info.daysUntilStatement === 1
                ? `Yarın Hesap Kesimi: ${acc.name}`
                : `${acc.name} — Hesap Kesimine ${info.daysUntilStatement} Gün`;

          const stmtDesc =
            info.remainingDebt > 0
              ? `Güncel borç: ${formatCurrency(info.remainingDebt, currency)} · Kesim: ${formatDateTr(info.nextStatementIso)}`
              : `Güncel borç yok · Kesim: ${formatDateTr(info.nextStatementIso)}`;

          items.push({
            id: `cc-stmt-${acc.id}-${info.nextStatementIso}`,
            category: "credit_card",
            severity: info.daysUntilStatement === 0 ? "warning" : "info",
            title: stmtTitle,
            description: stmtDesc,
            href: `/finans/hesap/${acc.id}`,
            dateLabel: formatDateTr(info.nextStatementIso),
          });
        }
      }
    }

    // 1. Yaklaşan / gecikmiş taksitler
    if (prefs.installments && visibleModules.finance !== false) {
      for (const plan of installmentPlans) {
        for (const pay of plan.payments) {
          if (pay.is_paid) continue;
          if (pay.due_date <= weekLater) {
            const isOverdue = pay.due_date < today;
            const isToday = pay.due_date === today;
            items.push({
              id: `inst-${pay.id}-${pay.due_date}`,
              category: "installment",
              severity: isOverdue || isToday ? "urgent" : "warning",
              title: isOverdue
                ? `Gecikmiş Taksit: ${plan.description}`
                : isToday
                  ? `Bugün Taksit Ödemesi: ${plan.description}`
                  : `Yaklaşan Taksit: ${plan.description}`,
              description: `${pay.installment_number}/${plan.installment_count}. taksit · ${formatCurrency(pay.amount, currency)} (${formatDateTr(pay.due_date)})`,
              href: "/finans?sekme=installments",
              dateLabel: formatDateTr(pay.due_date),
            });
          }
        }
      }
    }

    // 1.5 Kişi borç/alacak vade hatırlatmaları (<= 3 gün veya gecikmiş)
    if (prefs.installments && visibleModules.finance !== false) {
      const threeDaysLater = addDaysIso(today, 3);
      for (const pd of personDebts) {
        if (pd.settledAt || !pd.dueDate) continue;
        if (pd.dueDate <= threeDaysLater) {
          const remaining = Math.max(
            Math.round((pd.totalAmount - pd.paidAmount) * 100) / 100,
            0
          );
          if (remaining <= 0) continue;
          const isOverdue = pd.dueDate < today;
          const isToday = pd.dueDate === today;
          const dirLabel = pd.direction === "receivable" ? "Alacak" : "Borç";
          items.push({
            id: `pdebt-${pd.id}-${pd.dueDate}`,
            category: "installment",
            severity: isOverdue || isToday ? "urgent" : "warning",
            title: isOverdue
              ? `Geciken ${dirLabel}: ${pd.personName}`
              : isToday
                ? `Bugün ${dirLabel} Vadesi: ${pd.personName}`
                : `Yaklaşan ${dirLabel}: ${pd.personName}`,
            description: `Kalan ${formatCurrency(remaining, currency)} (${formatDateTr(pd.dueDate)})${pd.note ? ` · ${pd.note}` : ""}`,
            href: "/finans?sekme=reports",
            dateLabel: formatDateTr(pd.dueDate),
          });
        }
      }
    }

    // 2. Bütçe aşımı ve %80+ uyarıları
    if (prefs.budgets && budgets.length > 0) {
      const cycle = getBillingCycleRange(cycleStartDay, 0);
      const spentByCategory = new Map<string, number>();
      for (const tx of transactions) {
        if (
          tx.type === "expense" &&
          tx.category_id &&
          tx.transaction_date >= cycle.startDate &&
          tx.transaction_date <= cycle.endDate
        ) {
          spentByCategory.set(
            tx.category_id,
            (spentByCategory.get(tx.category_id) ?? 0) + tx.amount
          );
        }
      }

      for (const b of budgets) {
        if (b.monthly_limit <= 0) continue;
        const spent = spentByCategory.get(b.category_id) ?? 0;
        const pct = Math.round((spent / b.monthly_limit) * 100);
        if (pct >= 80) {
          const catName =
            categories.find((c) => c.id === b.category_id)?.name ?? "Kategori";
          const isOver = pct >= 100;
          items.push({
            id: `budget-${b.id}-${cycle.startDate}-${isOver ? "100" : "80"}`,
            category: "budget",
            severity: isOver ? "urgent" : "warning",
            title: isOver
              ? `Bütçe Aşıldı: ${catName} (%${pct})`
              : `Bütçe Sınırına Yaklaşıldı: ${catName} (%${pct})`,
            description: `${formatCurrency(spent, currency)} / ${formatCurrency(b.monthly_limit, currency)} harcandı`,
            href: "/finans?sekme=budgets",
          });
        }
      }
    }

    // 3. Bekleyen yapılacaklar & bugün tarihli görevler
    if (prefs.todos && visibleModules.todos !== false) {
      const openTodos = todos.filter((t) => !t.isDone);
      const dueTodayOrPast = openTodos.filter(
        (t) => t.dueDate && t.dueDate <= today
      );
      for (const todo of dueTodayOrPast.slice(0, 5)) {
        const isOverdue = Boolean(todo.dueDate && todo.dueDate < today);
        const listLabel =
          todo.listType === "shopping"
            ? "Market"
            : todo.listType === "reminder"
              ? "Hatırlatıcı"
              : "Genel";
        items.push({
          id: `todo-${todo.id}-${todo.dueDate}`,
          category: "todo",
          severity: isOverdue ? "urgent" : "info",
          title: isOverdue
            ? `Geciken Görev: ${todo.title}`
            : `Bugünkü Görev: ${todo.title}`,
          description: todo.dueTime
            ? `Saat ${todo.dueTime} · ${listLabel}`
            : listLabel,
          href: "/yapilacaklar",
          dateLabel: todo.dueDate ? formatDateTr(todo.dueDate) : undefined,
        });
      }
    }

    // 4. Bugünkü nöbet hatırlatması
    if (prefs.shifts && visibleModules.shifts !== false) {
      const targetName = (shiftSettings.myStaffName || "").trim().toLowerCase();
      for (const sched of shiftSchedules) {
        const staffList = sched.staff || [];
        const matched = targetName
          ? staffList.find((s) => s.name.trim().toLowerCase() === targetName)
          : staffList[0];
        if (!matched) continue;
        const code = matched.shifts?.[today];
        if (!code) continue;
        const meta = getShiftDisplayMeta(code);
        if (meta.kind === "off") continue;
        items.push({
          id: `shift-${sched.id}-${today}-${code}`,
          category: "shift",
          severity: "info",
          title: `Bugünkü Nöbet: ${meta.label} (${code})`,
          description: `${matched.name} · ${sched.periodLabel || sched.title || "Aktif Çizelge"}`,
          href: "/nobet",
          dateLabel: formatDateTr(today),
        });
        break;
      }
    }

    const severityRank: Record<NotificationSeverity, number> = {
      urgent: 0,
      warning: 1,
      info: 2,
    };
    return items.sort(
      (a, b) => severityRank[a.severity] - severityRank[b.severity]
    );
  }, [
    accounts,
    budgets,
    categories,
    currency,
    cycleStartDay,
    installmentPlans,
    personDebts,
    prefs,
    shiftSchedules,
    shiftSettings.myStaffName,
    todos,
    transactions,
    visibleModules.finance,
    visibleModules.shifts,
    visibleModules.todos,
  ]);

  const activeNotifications = useMemo(
    () => allNotifications.filter((n) => !dismissedIds.includes(n.id)),
    [allNotifications, dismissedIds]
  );

  // Günde en fazla bir kez acil bildirimleri tarayıcı/telefon bildirimi olarak gönder
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      permission !== "granted" ||
      activeNotifications.length === 0
    ) {
      return;
    }
    const urgent = activeNotifications.filter((n) => n.severity === "urgent");
    if (urgent.length === 0) return;

    const today = getTodayIsoDate();
    try {
      const lastDate = window.localStorage.getItem(LAST_PUSH_KEY);
      if (lastDate === today) return;
      window.localStorage.setItem(LAST_PUSH_KEY, today);
      const top = urgent[0];
      void triggerBrowserNotification({
        title: `Yönetim — ${top.title}`,
        body:
          urgent.length > 1
            ? `${top.description} (+${urgent.length - 1} acil hatırlatma daha)`
            : top.description,
        url: top.href,
        tag: `daily-urgent-${today}`,
      });
    } catch {
      // ignore
    }
  }, [activeNotifications, permission]);

  const [pushSubscribed, setPushSubscribed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return Boolean(window.localStorage.getItem(PUSH_SUB_KEY));
    } catch {
      return false;
    }
  });

  const subscribeWebPush = useCallback(async (): Promise<boolean> => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return false;
    }
    try {
      const vapidRes = await fetch("/api/push/vapid");
      if (!vapidRes.ok) return false;
      const vapidJson = (await vapidRes.json()) as {
        configured?: boolean;
        publicKey?: string | null;
      };
      if (!vapidJson.configured || !vapidJson.publicKey) return false;

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidJson.publicKey),
        });
      }
      const subJson = sub.toJSON();
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subJson),
      });
      if (!saveRes.ok) return false;
      window.localStorage.setItem(PUSH_SUB_KEY, JSON.stringify(subJson));
      setPushSubscribed(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const sendTestNotification = useCallback(
    async (params: {
      title: string;
      body: string;
      url?: string;
      tag?: string;
    }): Promise<boolean> => {
      if (typeof window !== "undefined") {
        try {
          const raw = window.localStorage.getItem(PUSH_SUB_KEY);
          if (raw) {
            const subscription = JSON.parse(raw);
            const res = await fetch("/api/push/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ subscription, ...params }),
            });
            if (res.ok) return true;
          }
        } catch {
          // fallback to local notification
        }
      }
      return triggerBrowserNotification(params);
    },
    []
  );

  return {
    notifications: activeNotifications,
    totalCount: activeNotifications.length,
    urgentCount: activeNotifications.filter((n) => n.severity === "urgent")
      .length,
    prefs,
    updatePrefs,
    permission,
    requestPermission,
    pushSubscribed,
    subscribeWebPush,
    sendTestNotification,
    dismissNotification,
    clearAllNotifications,
  };
}
