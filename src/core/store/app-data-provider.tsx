"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/core/supabase/client";
import {
  enqueueOfflineTodo,
  enqueueOfflineTransaction,
  getOfflineQueue,
  removeOfflineQueueItem,
  subscribeOfflineQueue,
} from "@/core/offline/offline-queue";
import type {
  CurrencyCode,
  ExpenseCategoryRow,
  FavoriteTeamRow,
  InstallmentPaymentRow,
  InstallmentPlanRow,
  ProfileRow,
  SavedLocationRow,
  ThemePreference,
} from "@/core/types/database";
import type {
  AccountIconKey,
  AccountRow,
  AccountType,
  CategoryBudgetRow,
  TransactionRow,
} from "@/modules/finance/accounts-types";
import {
  addMonthsIsoDate,
  getTodayIsoDate,
} from "@/modules/finance/format";
import {
  resolveModuleOrder,
  resolveModuleVisibility,
  serializeModuleConfig,
  type AppModuleId,
  type ModuleVisibilityMap,
} from "@/core/config/modules";
import type { TodoItem, TodoListType } from "@/modules/todos/types";
import type { InvestmentHolding } from "@/modules/finance/holdings-types";
import type { RecurringTemplate } from "@/modules/finance/recurring-types";
import type { PersonDebtItem } from "@/modules/finance/person-debts-types";
import {
  DEFAULT_SHIFT_SETTINGS,
  INITIAL_SHIFT_SCHEDULE,
  type ChiefEntryValue,
  type DutyChiefSchedule,
  type ShiftSchedule,
  type ShiftSettings,
} from "@/modules/shifts/data";

export interface AppUserInfo {
  id: string;
  email: string;
}

export interface FullInstallmentPlan extends InstallmentPlanRow {
  payments: InstallmentPaymentRow[];
  paidCount: number;
  remainingCount: number;
  remainingDebt: number;
  nextUnpaidDate: string | null;
}

interface CachedWorkspace {
  profile: ProfileRow | null;
  locations: SavedLocationRow[];
  favoriteTeams: FavoriteTeamRow[];
  accounts: AccountRow[];
  transactions: TransactionRow[];
  categories: ExpenseCategoryRow[];
  budgets: CategoryBudgetRow[];
  installmentPlans: InstallmentPlanRow[];
  installmentPayments: InstallmentPaymentRow[];
  accountsSchemaReady: boolean;
}

export interface MutationResult {
  ok: boolean;
  message: string;
}

interface ExtendedDashboardLayout {
  cards: { id: string; visible: boolean; order: number }[];
  todos?: TodoItem[];
  shiftSchedules?: ShiftSchedule[];
  shiftSettings?: ShiftSettings;
  chiefSchedules?: DutyChiefSchedule[];
  holdings?: InvestmentHolding[];
  recurringTemplates?: RecurringTemplate[];
  personDebts?: PersonDebtItem[];
}

interface AppDataContextValue {
  user: AppUserInfo | null;
  profile: ProfileRow | null;
  locations: SavedLocationRow[];
  favoriteTeams: FavoriteTeamRow[];
  accounts: AccountRow[];
  transactions: TransactionRow[];
  categories: ExpenseCategoryRow[];
  budgets: CategoryBudgetRow[];
  installmentPlans: FullInstallmentPlan[];
  accountsSchemaReady: boolean;
  loading: boolean;
  syncing: boolean;
  isOnline: boolean;
  pendingOfflineCount: number;
  isSyncingOffline: boolean;
  syncOfflineQueue: () => Promise<number>;
  privacyMode: boolean;
  setPrivacyMode: (val: boolean) => void;
  togglePrivacyMode: () => void;
  recurringTemplates: RecurringTemplate[];
  saveRecurringTemplates: (next: RecurringTemplate[]) => Promise<void>;
  personDebts: PersonDebtItem[];
  savePersonDebts: (next: PersonDebtItem[]) => Promise<void>;
  restoreBackupPayload: (patch: {
    todos?: TodoItem[];
    shiftSchedules?: ShiftSchedule[];
    shiftSettings?: ShiftSettings;
    chiefSchedules?: DutyChiefSchedule[];
    holdings?: InvestmentHolding[];
    recurringTemplates?: RecurringTemplate[];
    personDebts?: PersonDebtItem[];
    cards?: ProfileRow["dashboard_layout"]["cards"];
    theme?: ThemePreference;
    cycleStartDay?: number;
    categories?: Array<{ name: string; color: string }>;
    accounts?: Array<{
      name: string;
      account_type: AccountType;
      icon: AccountIconKey;
      color: string;
      balance: number;
      credit_limit?: number;
      statement_day?: number;
      due_day?: number;
      cycle_statement_total?: number;
      is_favorite?: boolean;
    }>;
  }) => Promise<{ restoredAccounts: number; restoredCategories: number }>;
  currency: CurrencyCode;
  cycleStartDay: number;
  visibleModules: ModuleVisibilityMap;
  moduleOrder: AppModuleId[];
  todos: TodoItem[];
  shiftSchedules: ShiftSchedule[];
  shiftSettings: ShiftSettings;
  chiefSchedules: DutyChiefSchedule[];
  holdings: InvestmentHolding[];
  refreshAll: () => Promise<void>;
  signOut: () => Promise<void>;
  updateTheme: (theme: ThemePreference) => Promise<void>;
  toggleModuleVisibility: (moduleId: AppModuleId) => Promise<void>;
  moveModule: (moduleId: AppModuleId, direction: "up" | "down") => Promise<void>;
  reorderModules: (nextOrder: AppModuleId[]) => Promise<void>;
  addTodo: (input: {
    listType: TodoListType;
    title: string;
    dueDate?: string | null;
    dueTime?: string | null;
  }) => Promise<void>;
  toggleTodo: (id: string) => Promise<void>;
  deleteTodo: (id: string) => Promise<void>;
  clearDoneTodos: (listType?: TodoListType) => Promise<void>;
  saveShiftSchedule: (schedule: ShiftSchedule) => Promise<void>;
  updateShiftCell: (
    scheduleId: string,
    staffName: string,
    dateIso: string,
    nextCode: string
  ) => Promise<void>;
  deleteShiftSchedule: (scheduleId: string) => Promise<void>;
  updateShiftSettings: (patch: Partial<ShiftSettings>) => Promise<void>;
  saveChiefSchedule: (schedule: DutyChiefSchedule) => Promise<void>;
  setDutyChiefForDate: (
    dateIso: string,
    entry: ChiefEntryValue | null
  ) => Promise<void>;
  deleteChiefSchedule: (scheduleId: string) => Promise<void>;
  addHolding: (
    input: Omit<InvestmentHolding, "id" | "updatedAt">
  ) => Promise<void>;
  updateHolding: (
    id: string,
    patch: Partial<Omit<InvestmentHolding, "id" | "updatedAt">>
  ) => Promise<void>;
  deleteHolding: (id: string) => Promise<void>;
  updateCycleStartDay: (day: number) => Promise<MutationResult>;
  toggleFavoriteTeam: (team: {
    id: string;
    name: string;
    logo: string | null;
    leagueName: string | null;
  }) => Promise<MutationResult>;
  createAccount: (input: {
    name: string;
    accountType: AccountType;
    icon: AccountIconKey;
    color: string;
    balance: number;
    creditLimit: number;
    statementDay: number;
    dueDay: number;
    cycleStatementTotal: number;
    isFavorite: boolean;
  }) => Promise<MutationResult>;
  updateAccount: (
    id: string,
    patch: Partial<AccountRow>
  ) => Promise<MutationResult>;
  deleteAccount: (id: string) => Promise<MutationResult>;
  createTransaction: (input: {
    type: "expense" | "income" | "transfer";
    accountId: string;
    toAccountId?: string | null;
    categoryId?: string | null;
    title?: string;
    note?: string;
    amount: number;
    transactionDate: string;
  }) => Promise<MutationResult>;
  updateTransaction: (
    txId: string,
    patch: {
      title?: string;
      amount?: number;
      transactionDate?: string;
      note?: string;
      categoryId?: string | null;
    }
  ) => Promise<MutationResult>;
  deleteTransaction: (txId: string) => Promise<MutationResult>;
  recordCardPayment: (input: {
    cardId: string;
    fromAccountId?: string | null;
    amount: number;
    paymentDate: string;
    note?: string;
  }) => Promise<MutationResult>;
  reconcileAccount: (
    accountId: string,
    targetBalance: number
  ) => Promise<MutationResult>;
  upsertBudget: (
    categoryId: string,
    monthlyLimit: number
  ) => Promise<MutationResult>;
  deleteBudget: (budgetId: string) => Promise<MutationResult>;
  createCategory: (name: string, color: string) => Promise<MutationResult>;
  deleteCategory: (categoryId: string) => Promise<MutationResult>;
  createInstallmentPlan: (input: {
    description: string;
    accountId?: string | null;
    accountLabel?: string;
    totalAmount: number;
    installmentCount: number;
    alreadyPaidCount: number;
    startDate: string;
    firstDueDate: string;
  }) => Promise<MutationResult>;
  updateInstallmentPlan: (
    planId: string,
    input: {
      description: string;
      accountId?: string | null;
      accountLabel?: string;
      totalAmount: number;
      installmentCount: number;
      alreadyPaidCount: number;
      firstDueDate: string;
    }
  ) => Promise<MutationResult>;
  toggleInstallmentPayment: (
    paymentId: string,
    planId: string,
    markAsPaid: boolean
  ) => Promise<MutationResult>;
  deleteInstallmentPlan: (planId: string) => Promise<MutationResult>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

const EMPTY_CACHE: CachedWorkspace = {
  profile: null,
  locations: [],
  favoriteTeams: [],
  accounts: [],
  transactions: [],
  categories: [],
  budgets: [],
  installmentPlans: [],
  installmentPayments: [],
  accountsSchemaReady: true,
};

function cacheKeyFor(userId: string) {
  return `yp_workspace_v2_${userId}`;
}

function readLocalCache(userId: string): CachedWorkspace | null {
  try {
    const raw = localStorage.getItem(cacheKeyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWorkspace>;
    return {
      ...EMPTY_CACHE,
      ...parsed,
      favoriteTeams: parsed.favoriteTeams ?? [],
    };
  } catch {
    return null;
  }
}

function writeLocalCache(userId: string, data: CachedWorkspace) {
  try {
    localStorage.setItem(cacheKeyFor(userId), JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function normalizeAccount(a: AccountRow): AccountRow {
  return {
    ...a,
    balance: Number(a.balance),
    credit_limit: Number(a.credit_limit),
    cycle_statement_total: Number(a.cycle_statement_total),
    cycle_paid_amount: Number(a.cycle_paid_amount),
  };
}

function normalizeTx(t: TransactionRow): TransactionRow {
  return {
    ...t,
    amount: Number(t.amount),
    signed_delta: Number(t.signed_delta),
  };
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AppUserInfo | null>(null);
  const [workspace, setWorkspace] = useState<CachedWorkspace>(EMPTY_CACHE);
  const workspaceRef = useRef<CachedWorkspace>(EMPTY_CACHE);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [pendingOfflineCount, setPendingOfflineCount] = useState<number>(() =>
    getOfflineQueue().length
  );
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);
  const [privacyMode, setPrivacyModeState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("yonetim_privacy_mode_v1") === "1";
    } catch {
      return false;
    }
  });

  const setPrivacyMode = useCallback((val: boolean) => {
    setPrivacyModeState(val);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("yonetim_privacy_mode_v1", val ? "1" : "0");
      } catch {
        // ignore
      }
    }
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyModeState((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            "yonetim_privacy_mode_v1",
            next ? "1" : "0"
          );
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const unsubQueue = subscribeOfflineQueue(() => {
      setPendingOfflineCount(getOfflineQueue().length);
    });
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      unsubQueue();
    };
  }, []);

  const supabase = useMemo(() => createBrowserSupabaseClient(), []);

  const fetchWorkspace = useCallback(
    async (userId: string) => {
      setSyncing(true);
      try {
        const [
          profileRes,
          locRes,
          favTeamsRes,
          accRes,
          txRes,
          catRes,
          budgetRes,
          plansRes,
          paymentsRes,
        ] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", userId).single(),
          supabase
            .from("saved_locations")
            .select("*")
            .eq("user_id", userId)
            .order("is_default", { ascending: false })
            .order("sort_order", { ascending: true }),
          supabase
            .from("favorite_teams")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: true }),
          supabase
            .from("accounts")
            .select("*")
            .eq("user_id", userId)
            .order("is_favorite", { ascending: false })
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true }),
          supabase
            .from("transactions")
            .select("*")
            .eq("user_id", userId)
            .order("transaction_date", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(400),
          supabase
            .from("expense_categories")
            .select("*")
            .eq("user_id", userId)
            .order("is_default", { ascending: false })
            .order("name", { ascending: true }),
          supabase
            .from("category_budgets")
            .select("*")
            .eq("user_id", userId),
          supabase
            .from("installment_plans")
            .select("*")
            .eq("user_id", userId)
            .order("status", { ascending: true })
            .order("end_date", { ascending: true }),
          supabase
            .from("installment_payments")
            .select("*")
            .eq("user_id", userId)
            .order("installment_number", { ascending: true }),
        ]);

        const missingAccounts =
          accRes.error?.code === "42P01" ||
          accRes.error?.code === "PGRST205" ||
          Boolean(accRes.error?.message?.includes("Could not find the table"));

        const next: CachedWorkspace = {
          profile: (profileRes.data as ProfileRow | null) ?? null,
          locations: (locRes.data as SavedLocationRow[] | null) ?? [],
          favoriteTeams: (favTeamsRes.data as FavoriteTeamRow[] | null) ?? [],
          accounts: missingAccounts
            ? []
            : ((accRes.data as AccountRow[] | null) ?? []).map(normalizeAccount),
          transactions: missingAccounts
            ? []
            : ((txRes.data as TransactionRow[] | null) ?? []).map(normalizeTx),
          categories: (catRes.data as ExpenseCategoryRow[] | null) ?? [],
          budgets: ((budgetRes.data as CategoryBudgetRow[] | null) ?? []).map(
            (b) => ({ ...b, monthly_limit: Number(b.monthly_limit) })
          ),
          installmentPlans: (
            (plansRes.data as InstallmentPlanRow[] | null) ?? []
          ).map((p) => ({
            ...p,
            total_amount: Number(p.total_amount),
            monthly_amount: Number(p.monthly_amount),
          })),
          installmentPayments: (
            (paymentsRes.data as InstallmentPaymentRow[] | null) ?? []
          ).map((p) => ({ ...p, amount: Number(p.amount) })),
          accountsSchemaReady: !missingAccounts,
        };

        workspaceRef.current = next;
        setWorkspace(next);
        writeLocalCache(userId, next);
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [supabase]
  );

  // İlk açılışta: yerel oturumu 0ms oku -> localStorage'dan anında göster -> arka planda senkronize et
  useEffect(() => {
    let active = true;
    async function boot() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (!session?.user) {
        await supabase.auth.signOut();
        setLoading(false);
        router.replace("/giris");
        return;
      }

      const u: AppUserInfo = {
        id: session.user.id,
        email: session.user.email ?? "",
      };
      setUser(u);

      const cached = readLocalCache(u.id);
      if (cached) {
        workspaceRef.current = cached;
        setWorkspace(cached);
        setLoading(false);
      }

      await fetchWorkspace(u.id);
    }

    void boot();
    return () => {
      active = false;
    };
  }, [supabase, fetchWorkspace, router]);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    await fetchWorkspace(user.id);
  }, [user, fetchWorkspace]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    workspaceRef.current = EMPTY_CACHE;
    setWorkspace(EMPTY_CACHE);
    router.replace("/giris");
    router.refresh();
  }, [supabase, router]);

  const commitWorkspace = useCallback(
    (updater: (prev: CachedWorkspace) => CachedWorkspace) => {
      const next = updater(workspaceRef.current);
      workspaceRef.current = next;
      if (user) writeLocalCache(user.id, next);
      setWorkspace(next);
    },
    [user]
  );

  const currency: CurrencyCode = workspace.profile?.default_currency ?? "TRY";
  const cycleStartDay =
    (
      workspace.profile as unknown as {
        billing_cycle_start_day?: number;
      } | null
    )?.billing_cycle_start_day ?? 15;

  const extendedLayout = useMemo(
    () =>
      (workspace.profile?.dashboard_layout as unknown as ExtendedDashboardLayout | null) ??
      null,
    [workspace.profile?.dashboard_layout]
  );

  const visibleModules = useMemo(
    () => resolveModuleVisibility(extendedLayout, user?.email),
    [extendedLayout, user?.email]
  );

  const moduleOrder = useMemo(
    () => resolveModuleOrder(extendedLayout),
    [extendedLayout]
  );

  const todos: TodoItem[] = useMemo(
    () => (Array.isArray(extendedLayout?.todos) ? extendedLayout.todos : []),
    [extendedLayout]
  );

  const shiftSchedules: ShiftSchedule[] = useMemo(() => {
    if (
      Array.isArray(extendedLayout?.shiftSchedules) &&
      extendedLayout.shiftSchedules.length > 0
    ) {
      return extendedLayout.shiftSchedules;
    }
    return [INITIAL_SHIFT_SCHEDULE];
  }, [extendedLayout]);

  const shiftSettings: ShiftSettings = useMemo(
    () => ({
      ...DEFAULT_SHIFT_SETTINGS,
      ...(extendedLayout?.shiftSettings ?? {}),
    }),
    [extendedLayout]
  );

  const chiefSchedules: DutyChiefSchedule[] = useMemo(
    () =>
      Array.isArray(extendedLayout?.chiefSchedules)
        ? extendedLayout.chiefSchedules
        : [],
    [extendedLayout]
  );

  const holdings: InvestmentHolding[] = useMemo(
    () =>
      Array.isArray(extendedLayout?.holdings) ? extendedLayout.holdings : [],
    [extendedLayout]
  );

  const recurringTemplates: RecurringTemplate[] = useMemo(
    () =>
      Array.isArray(extendedLayout?.recurringTemplates)
        ? extendedLayout.recurringTemplates
        : [],
    [extendedLayout]
  );

  const personDebts: PersonDebtItem[] = useMemo(
    () =>
      Array.isArray(extendedLayout?.personDebts)
        ? extendedLayout.personDebts
        : [],
    [extendedLayout]
  );

  const persistLayoutPatch = useCallback(
    async (patch: Partial<ExtendedDashboardLayout>) => {
      if (!user) return;
      const currentLayout: ExtendedDashboardLayout = {
        cards: serializeModuleConfig(visibleModules, moduleOrder).cards,
        todos,
        shiftSchedules,
        shiftSettings,
        chiefSchedules,
        holdings,
        recurringTemplates,
        personDebts,
      };
      const nextLayout: ExtendedDashboardLayout = {
        ...currentLayout,
        ...patch,
      };

      commitWorkspace((prev) =>
        prev.profile
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                dashboard_layout:
                  nextLayout as unknown as ProfileRow["dashboard_layout"],
              },
            }
          : prev
      );

      await supabase
        .from("profiles")
        .update({ dashboard_layout: nextLayout })
        .eq("id", user.id);
    },
    [
      user,
      visibleModules,
      moduleOrder,
      todos,
      shiftSchedules,
      shiftSettings,
      chiefSchedules,
      holdings,
      recurringTemplates,
      personDebts,
      commitWorkspace,
      supabase,
    ]
  );

  const saveRecurringTemplates = useCallback(
    async (next: RecurringTemplate[]) => {
      await persistLayoutPatch({ recurringTemplates: next });
    },
    [persistLayoutPatch]
  );

  const savePersonDebts = useCallback(
    async (next: PersonDebtItem[]) => {
      await persistLayoutPatch({ personDebts: next });
    },
    [persistLayoutPatch]
  );

  const migratedRecurringRef = useRef(false);
  useEffect(() => {
    if (
      migratedRecurringRef.current ||
      !user ||
      !workspace.profile ||
      typeof window === "undefined"
    ) {
      return;
    }
    if (
      Array.isArray(extendedLayout?.recurringTemplates) &&
      extendedLayout.recurringTemplates.length > 0
    ) {
      migratedRecurringRef.current = true;
      return;
    }
    try {
      const raw = window.localStorage.getItem("yonetim_recurring_templates_v1");
      if (!raw) {
        migratedRecurringRef.current = true;
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        migratedRecurringRef.current = true;
        void persistLayoutPatch({
          recurringTemplates: parsed as RecurringTemplate[],
        });
      } else {
        migratedRecurringRef.current = true;
      }
    } catch {
      migratedRecurringRef.current = true;
    }
  }, [user, workspace.profile, extendedLayout, persistLayoutPatch]);

  const updateTheme = useCallback(
    async (theme: ThemePreference) => {
      if (!user) return;
      commitWorkspace((prev) =>
        prev.profile ? { ...prev, profile: { ...prev.profile, theme } } : prev
      );
      await supabase.from("profiles").update({ theme }).eq("id", user.id);
    },
    [user, supabase, commitWorkspace]
  );

  const toggleModuleVisibility = useCallback(
    async (moduleId: AppModuleId) => {
      const nextMap: ModuleVisibilityMap = {
        ...visibleModules,
        [moduleId]: !visibleModules[moduleId],
      };
      await persistLayoutPatch({
        cards: serializeModuleConfig(nextMap, moduleOrder).cards,
      });
    },
    [visibleModules, moduleOrder, persistLayoutPatch]
  );

  const reorderModules = useCallback(
    async (nextOrder: AppModuleId[]) => {
      await persistLayoutPatch({
        cards: serializeModuleConfig(visibleModules, nextOrder).cards,
      });
    },
    [visibleModules, persistLayoutPatch]
  );

  const moveModule = useCallback(
    async (moduleId: AppModuleId, direction: "up" | "down") => {
      const idx = moduleOrder.indexOf(moduleId);
      if (idx === -1) return;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= moduleOrder.length) return;
      const next = [...moduleOrder];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      await persistLayoutPatch({
        cards: serializeModuleConfig(visibleModules, next).cards,
      });
    },
    [moduleOrder, visibleModules, persistLayoutPatch]
  );

  const addTodo: AppDataContextValue["addTodo"] = useCallback(
    async (input) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return;
      const newItem: TodoItem = {
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `todo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        listType: input.listType,
        title: cleanTitle,
        dueDate: input.dueDate ?? null,
        dueTime: input.dueTime ?? null,
        isDone: false,
        createdAt: new Date().toISOString(),
        doneAt: null,
      };
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineTodo({
          listType: input.listType,
          title: cleanTitle,
          dueDate: input.dueDate ?? null,
          dueTime: input.dueTime ?? null,
        });
        commitWorkspace((prev) => {
          if (!prev.profile) return prev;
          const rawLayout = (prev.profile.dashboard_layout ?? {}) as Record<
            string,
            unknown
          >;
          return {
            ...prev,
            profile: {
              ...prev.profile,
              dashboard_layout: {
                ...rawLayout,
                todos: [newItem, ...todos],
              } as unknown as ProfileRow["dashboard_layout"],
            },
          };
        });
        return;
      }
      await persistLayoutPatch({ todos: [newItem, ...todos] });
    },
    [todos, persistLayoutPatch, commitWorkspace]
  );

  const toggleTodo = useCallback(
    async (id: string) => {
      const next = todos.map((t) =>
        t.id === id
          ? {
              ...t,
              isDone: !t.isDone,
              doneAt: !t.isDone ? new Date().toISOString() : null,
            }
          : t
      );
      await persistLayoutPatch({ todos: next });
    },
    [todos, persistLayoutPatch]
  );

  const deleteTodo = useCallback(
    async (id: string) => {
      await persistLayoutPatch({ todos: todos.filter((t) => t.id !== id) });
    },
    [todos, persistLayoutPatch]
  );

  const clearDoneTodos = useCallback(
    async (listType?: TodoListType) => {
      const next = todos.filter((t) => {
        if (!t.isDone) return true;
        if (listType && t.listType !== listType) return true;
        return false;
      });
      await persistLayoutPatch({ todos: next });
    },
    [todos, persistLayoutPatch]
  );

  const saveShiftSchedule = useCallback(
    async (schedule: ShiftSchedule) => {
      const others = shiftSchedules.filter((s) => s.id !== schedule.id);
      const next = [
        { ...schedule, updatedAt: new Date().toISOString() },
        ...others,
      ];
      await persistLayoutPatch({ shiftSchedules: next });
    },
    [shiftSchedules, persistLayoutPatch]
  );

  const updateShiftCell = useCallback(
    async (
      scheduleId: string,
      staffName: string,
      dateIso: string,
      nextCode: string
    ) => {
      const next = shiftSchedules.map((sch) => {
        if (sch.id !== scheduleId) return sch;
        return {
          ...sch,
          updatedAt: new Date().toISOString(),
          staff: sch.staff.map((p) => {
            if (p.name !== staffName) return p;
            const nextShifts = { ...p.shifts };
            if (nextCode) {
              nextShifts[dateIso] = nextCode;
            } else {
              delete nextShifts[dateIso];
            }
            return { ...p, shifts: nextShifts };
          }),
        };
      });
      await persistLayoutPatch({ shiftSchedules: next });
    },
    [shiftSchedules, persistLayoutPatch]
  );

  const deleteShiftSchedule = useCallback(
    async (scheduleId: string) => {
      const remaining = shiftSchedules.filter((s) => s.id !== scheduleId);
      await persistLayoutPatch({
        shiftSchedules:
          remaining.length > 0 ? remaining : [INITIAL_SHIFT_SCHEDULE],
      });
    },
    [shiftSchedules, persistLayoutPatch]
  );

  const updateShiftSettings = useCallback(
    async (patch: Partial<ShiftSettings>) => {
      await persistLayoutPatch({
        shiftSettings: { ...shiftSettings, ...patch },
      });
    },
    [shiftSettings, persistLayoutPatch]
  );

  const saveChiefSchedule = useCallback(
    async (schedule: DutyChiefSchedule) => {
      const others = chiefSchedules.filter((c) => c.id !== schedule.id);
      await persistLayoutPatch({
        chiefSchedules: [
          { ...schedule, updatedAt: new Date().toISOString() },
          ...others,
        ],
      });
    },
    [chiefSchedules, persistLayoutPatch]
  );

  const setDutyChiefForDate = useCallback(
    async (dateIso: string, entry: ChiefEntryValue | null) => {
      let normalized: ChiefEntryValue | null = null;
      if (typeof entry === "string") {
        const clean = entry.trim().toLocaleUpperCase("tr-TR");
        normalized = clean || null;
      } else if (entry) {
        const day = entry.day?.trim().toLocaleUpperCase("tr-TR") || undefined;
        const night =
          entry.night?.trim().toLocaleUpperCase("tr-TR") || undefined;
        const allDay =
          entry.allDay?.trim().toLocaleUpperCase("tr-TR") || undefined;
        if (day || night || allDay) {
          normalized = { day, night, allDay };
        }
      }

      const ym = dateIso.slice(0, 7);
      const targetId = `chief_manual_${ym}`;
      const existing =
        chiefSchedules.find((c) => c.entries[dateIso] !== undefined) ??
        chiefSchedules.find((c) => c.id === targetId);

      if (existing) {
        const nextEntries = { ...existing.entries };
        if (normalized) nextEntries[dateIso] = normalized;
        else delete nextEntries[dateIso];
        const nextList = chiefSchedules.map((c) =>
          c.id === existing.id
            ? { ...c, entries: nextEntries, updatedAt: new Date().toISOString() }
            : c
        );
        await persistLayoutPatch({ chiefSchedules: nextList });
      } else if (normalized) {
        const newSch: DutyChiefSchedule = {
          id: targetId,
          title: `${ym} Nöbetçi Şef Listesi`,
          periodLabel: ym,
          entries: { [dateIso]: normalized },
          updatedAt: new Date().toISOString(),
        };
        await persistLayoutPatch({
          chiefSchedules: [newSch, ...chiefSchedules],
        });
      }
    },
    [chiefSchedules, persistLayoutPatch]
  );

  const deleteChiefSchedule = useCallback(
    async (scheduleId: string) => {
      await persistLayoutPatch({
        chiefSchedules: chiefSchedules.filter((c) => c.id !== scheduleId),
      });
    },
    [chiefSchedules, persistLayoutPatch]
  );

  const addHolding = useCallback(
    async (input: Omit<InvestmentHolding, "id" | "updatedAt">) => {
      const nextItem: InvestmentHolding = {
        ...input,
        id: `hold_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        institution: input.institution.trim() || "Genel",
        updatedAt: new Date().toISOString(),
      };
      await persistLayoutPatch({ holdings: [nextItem, ...holdings] });
    },
    [holdings, persistLayoutPatch]
  );

  const updateHolding = useCallback(
    async (
      id: string,
      patch: Partial<Omit<InvestmentHolding, "id" | "updatedAt">>
    ) => {
      const next = holdings.map((h) =>
        h.id === id
          ? {
              ...h,
              ...patch,
              code: patch.code ? patch.code.trim().toUpperCase() : h.code,
              name: patch.name !== undefined ? patch.name.trim() : h.name,
              institution:
                patch.institution !== undefined
                  ? patch.institution.trim() || "Genel"
                  : h.institution,
              updatedAt: new Date().toISOString(),
            }
          : h
      );
      await persistLayoutPatch({ holdings: next });
    },
    [holdings, persistLayoutPatch]
  );

  const deleteHolding = useCallback(
    async (id: string) => {
      await persistLayoutPatch({
        holdings: holdings.filter((h) => h.id !== id),
      });
    },
    [holdings, persistLayoutPatch]
  );

  const updateCycleStartDay = useCallback(
    async (day: number): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const safeDay = Math.min(Math.max(Math.round(day), 1), 28);
      commitWorkspace((prev) =>
        prev.profile
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                billing_cycle_start_day: safeDay,
              } as ProfileRow,
            }
          : prev
      );
      const { error } = await supabase
        .from("profiles")
        .update({ billing_cycle_start_day: safeDay })
        .eq("id", user.id);
      if (error) return { ok: false, message: "Döngü günü kaydedilemedi." };
      return { ok: true, message: `Döngü ayın ${safeDay}. günü olarak ayarlandı.` };
    },
    [user, supabase, commitWorkspace]
  );

  const createAccount: AppDataContextValue["createAccount"] = useCallback(
    async (input) => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const finalBalance =
        input.accountType === "credit_card"
          ? Math.abs(input.balance)
          : input.balance;

      const { data: created, error } = await supabase
        .from("accounts")
        .insert({
          user_id: user.id,
          name: input.name.trim(),
          account_type: input.accountType,
          icon: input.icon,
          color: input.color,
          balance: finalBalance,
          credit_limit: input.creditLimit,
          statement_day: input.statementDay,
          due_day: input.dueDay,
          cycle_statement_total:
            input.cycleStatementTotal > 0
              ? input.cycleStatementTotal
              : input.accountType === "credit_card"
                ? finalBalance
                : 0,
          cycle_paid_amount: 0,
          currency,
          is_favorite: input.isFavorite,
        })
        .select("*")
        .single();

      if (error || !created) {
        return { ok: false, message: "Hesap eklenemedi." };
      }

      const normAcc = normalizeAccount(created as AccountRow);
      const { data: initTx } = await supabase
        .from("transactions")
        .insert({
          user_id: user.id,
          account_id: normAcc.id,
          type: "reconciliation",
          title: "Genel Gelir",
          note: "Başlangıç miktarı",
          amount: Math.abs(finalBalance),
          signed_delta: finalBalance,
          transaction_date: getTodayIsoDate(),
          currency,
        })
        .select("*")
        .single();

      commitWorkspace((prev) => ({
        ...prev,
        accounts: [...prev.accounts, normAcc].sort(
          (a, b) => Number(b.is_favorite) - Number(a.is_favorite)
        ),
        transactions: initTx
          ? [normalizeTx(initTx as TransactionRow), ...prev.transactions]
          : prev.transactions,
      }));

      return { ok: true, message: `${normAcc.name} hesabı eklendi.` };
    },
    [user, supabase, currency, commitWorkspace]
  );

  const updateAccount: AppDataContextValue["updateAccount"] = useCallback(
    async (id, patch) => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      commitWorkspace((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, ...patch } : a
        ),
      }));
      const { error } = await supabase
        .from("accounts")
        .update(patch)
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) {
        await fetchWorkspace(user.id);
        return { ok: false, message: "Hesap güncellenemedi." };
      }
      return { ok: true, message: "Hesap güncellendi." };
    },
    [user, supabase, commitWorkspace, fetchWorkspace]
  );

  const deleteAccount = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      commitWorkspace((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
        transactions: prev.transactions.filter(
          (t) => t.account_id !== id && t.to_account_id !== id
        ),
      }));
      const { error } = await supabase
        .from("accounts")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) {
        await fetchWorkspace(user.id);
        return { ok: false, message: "Hesap silinemedi." };
      }
      return { ok: true, message: "Hesap silindi." };
    },
    [user, supabase, commitWorkspace, fetchWorkspace]
  );

  const createTransaction: AppDataContextValue["createTransaction"] =
    useCallback(
      async (input) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const liveWorkspace = workspaceRef.current;
        const acc = liveWorkspace.accounts.find((a) => a.id === input.accountId);
        if (!acc) return { ok: false, message: "Hesap bulunamadı." };

        const cat = input.categoryId
          ? liveWorkspace.categories.find((c) => c.id === input.categoryId)
          : null;

        if (input.type === "transfer") {
          const targetAcc = liveWorkspace.accounts.find(
            (a) => a.id === input.toAccountId
          );
          if (!targetAcc || targetAcc.id === acc.id) {
            return { ok: false, message: "Farklı bir hedef hesap seçin." };
          }
          const sourceDelta =
            acc.account_type === "credit_card" ? input.amount : -input.amount;
          const nextSourceBal =
            Math.round((acc.balance + sourceDelta) * 100) / 100;
          const targetDelta =
            targetAcc.account_type === "credit_card"
              ? -input.amount
              : input.amount;
          const nextTargetBal =
            targetAcc.account_type === "credit_card"
              ? Math.max(
                  Math.round((targetAcc.balance + targetDelta) * 100) / 100,
                  0
                )
              : Math.round((targetAcc.balance + targetDelta) * 100) / 100;
          const nextTargetPaid =
            targetAcc.account_type === "credit_card"
              ? Math.round(
                  (targetAcc.cycle_paid_amount + input.amount) * 100
                ) / 100
              : targetAcc.cycle_paid_amount;

          const { data: inserted, error } = await supabase
            .from("transactions")
            .insert({
              user_id: user.id,
              account_id: acc.id,
              to_account_id: targetAcc.id,
              type:
                targetAcc.account_type === "credit_card"
                  ? "payment"
                  : "transfer",
              title:
                targetAcc.account_type === "credit_card"
                  ? `${targetAcc.name} Ödemesi`
                  : `${acc.name} → ${targetAcc.name}`,
              note: input.note?.trim() ?? "",
              amount: input.amount,
              signed_delta: sourceDelta,
              transaction_date: input.transactionDate,
              currency,
            })
            .select("*")
            .single();

          if (error || !inserted) {
            return { ok: false, message: "Transfer kaydedilemedi." };
          }

          commitWorkspace((prev) => ({
            ...prev,
            accounts: prev.accounts.map((a) => {
              if (a.id === acc.id) return { ...a, balance: nextSourceBal };
              if (a.id === targetAcc.id) {
                return {
                  ...a,
                  balance: nextTargetBal,
                  cycle_paid_amount: nextTargetPaid,
                };
              }
              return a;
            }),
            transactions: [
              normalizeTx(inserted as TransactionRow),
              ...prev.transactions,
            ],
          }));

          await Promise.all([
            supabase
              .from("accounts")
              .update({ balance: nextSourceBal })
              .eq("id", acc.id)
              .eq("user_id", user.id),
            supabase
              .from("accounts")
              .update({
                balance: nextTargetBal,
                cycle_paid_amount: nextTargetPaid,
              })
              .eq("id", targetAcc.id)
              .eq("user_id", user.id),
          ]);

          return { ok: true, message: "İşlem kaydedildi." };
        }

        const isExpense = input.type === "expense";
        const delta = isExpense
          ? acc.account_type === "credit_card"
            ? input.amount
            : -input.amount
          : acc.account_type === "credit_card"
            ? -input.amount
            : input.amount;

        const nextBal =
          acc.account_type === "credit_card"
            ? Math.max(Math.round((acc.balance + delta) * 100) / 100, 0)
            : Math.round((acc.balance + delta) * 100) / 100;

        const nextPaid =
          acc.account_type === "credit_card" && !isExpense
            ? Math.round((acc.cycle_paid_amount + input.amount) * 100) / 100
            : acc.cycle_paid_amount;

        const resolvedTitle =
          input.title?.trim() ||
          cat?.name ||
          (isExpense ? "Genel" : "Genel Gelir");

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          enqueueOfflineTransaction({
            type: input.type,
            accountId: acc.id,
            toAccountId: input.toAccountId ?? null,
            categoryId: input.categoryId ?? null,
            title: resolvedTitle,
            note: input.note?.trim() ?? "",
            amount: input.amount,
            transactionDate: input.transactionDate,
          });
          const tempTx: TransactionRow = {
            id: `offline_tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            user_id: user.id,
            account_id: acc.id,
            to_account_id: null,
            category_id: input.categoryId || null,
            type: isExpense ? "expense" : "income",
            title: resolvedTitle,
            note: input.note?.trim() ?? "",
            amount: input.amount,
            signed_delta: delta,
            transaction_date: input.transactionDate,
            currency,
            created_at: new Date().toISOString(),
          };
          commitWorkspace((prev) => ({
            ...prev,
            accounts: prev.accounts.map((a) =>
              a.id === acc.id
                ? { ...a, balance: nextBal, cycle_paid_amount: nextPaid }
                : a
            ),
            transactions: [tempTx, ...prev.transactions],
          }));
          return {
            ok: true,
            message: "Çevrimdışı kuyruğa alındı — bağlantı gelince eşitlenecek.",
          };
        }

        const { data: inserted, error } = await supabase
          .from("transactions")
          .insert({
            user_id: user.id,
            account_id: acc.id,
            category_id: input.categoryId || null,
            type: isExpense ? "expense" : "income",
            title: resolvedTitle,
            note: input.note?.trim() ?? "",
            amount: input.amount,
            signed_delta: delta,
            transaction_date: input.transactionDate,
            currency,
          })
          .select("*")
          .single();

        if (error || !inserted) {
          return { ok: false, message: "İşlem kaydedilemedi." };
        }

        commitWorkspace((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === acc.id
              ? { ...a, balance: nextBal, cycle_paid_amount: nextPaid }
              : a
          ),
          transactions: [
            normalizeTx(inserted as TransactionRow),
            ...prev.transactions,
          ],
        }));

        await supabase
          .from("accounts")
          .update({ balance: nextBal, cycle_paid_amount: nextPaid })
          .eq("id", acc.id)
          .eq("user_id", user.id);

        return { ok: true, message: "İşlem kaydedildi." };
      },
      [user, supabase, currency, commitWorkspace]
    );

  const updateTransaction: AppDataContextValue["updateTransaction"] =
    useCallback(
      async (txId, patch) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const liveWorkspace = workspaceRef.current;
        const tx = liveWorkspace.transactions.find((t) => t.id === txId);
        if (!tx) return { ok: false, message: "İşlem bulunamadı." };

        const acc = liveWorkspace.accounts.find((a) => a.id === tx.account_id);
        const nextTitle =
          patch.title !== undefined && patch.title.trim()
            ? patch.title.trim()
            : tx.title;
        const nextAmount =
          patch.amount !== undefined &&
          Number.isFinite(patch.amount) &&
          patch.amount > 0
            ? Math.round(patch.amount * 100) / 100
            : tx.amount;
        const nextDate = patch.transactionDate?.trim() || tx.transaction_date;
        const nextNote =
          patch.note !== undefined ? patch.note.trim() : tx.note;
        const nextCategoryId =
          patch.categoryId !== undefined
            ? patch.categoryId || null
            : tx.category_id;

        // Yeni signed_delta hesapla (mevcut işaret yönünü koru)
        const sign = tx.signed_delta < 0 ? -1 : 1;
        const nextSignedDelta =
          Math.round(sign * nextAmount * 100) / 100;
        const balanceDiff =
          Math.round((nextSignedDelta - tx.signed_delta) * 100) / 100;

        const nextAccBal = acc
          ? acc.account_type === "credit_card"
            ? Math.max(Math.round((acc.balance + balanceDiff) * 100) / 100, 0)
            : Math.round((acc.balance + balanceDiff) * 100) / 100
          : 0;

        commitWorkspace((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === txId
              ? {
                  ...t,
                  title: nextTitle,
                  amount: nextAmount,
                  signed_delta: nextSignedDelta,
                  transaction_date: nextDate,
                  note: nextNote,
                  category_id: nextCategoryId,
                }
              : t
          ),
          accounts:
            acc && balanceDiff !== 0
              ? prev.accounts.map((a) =>
                  a.id === acc.id ? { ...a, balance: nextAccBal } : a
                )
              : prev.accounts,
        }));

        const ops: PromiseLike<unknown>[] = [
          supabase
            .from("transactions")
            .update({
              title: nextTitle,
              amount: nextAmount,
              signed_delta: nextSignedDelta,
              transaction_date: nextDate,
              note: nextNote,
              category_id: nextCategoryId,
            })
            .eq("id", txId)
            .eq("user_id", user.id),
        ];

        if (acc && balanceDiff !== 0) {
          ops.push(
            supabase
              .from("accounts")
              .update({ balance: nextAccBal })
              .eq("id", acc.id)
              .eq("user_id", user.id)
          );
        }

        await Promise.all(ops);
        return { ok: true, message: "İşlem güncellendi." };
      },
      [user, supabase, commitWorkspace]
    );

  const deleteTransaction = useCallback(
    async (txId: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const liveWorkspace = workspaceRef.current;
      const tx = liveWorkspace.transactions.find((t) => t.id === txId);
      if (!tx) return { ok: false, message: "İşlem bulunamadı." };

      const acc = liveWorkspace.accounts.find((a) => a.id === tx.account_id);
      const targetAcc = tx.to_account_id
        ? liveWorkspace.accounts.find((a) => a.id === tx.to_account_id)
        : null;

      const nextAccBal = acc
        ? acc.account_type === "credit_card"
          ? Math.max(Math.round((acc.balance - tx.signed_delta) * 100) / 100, 0)
          : Math.round((acc.balance - tx.signed_delta) * 100) / 100
        : 0;

      // Anında (0ms) arayüzden kaldır ve bakiyeyi geri al
      commitWorkspace((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
        accounts: prev.accounts.map((a) => {
          if (acc && a.id === acc.id) return { ...a, balance: nextAccBal };
          if (targetAcc && a.id === targetAcc.id) {
            if (targetAcc.account_type === "credit_card") {
              return {
                ...a,
                balance: Math.round((a.balance + tx.amount) * 100) / 100,
                cycle_paid_amount: Math.max(
                  Math.round((a.cycle_paid_amount - tx.amount) * 100) / 100,
                  0
                ),
              };
            }
            return {
              ...a,
              balance: Math.round((a.balance - tx.amount) * 100) / 100,
            };
          }
          return a;
        }),
      }));

      const ops: PromiseLike<unknown>[] = [
        supabase
          .from("transactions")
          .delete()
          .eq("id", txId)
          .eq("user_id", user.id),
      ];
      if (acc) {
        ops.push(
          supabase
            .from("accounts")
            .update({ balance: nextAccBal })
            .eq("id", acc.id)
            .eq("user_id", user.id)
        );
      }
      if (targetAcc) {
        const patch =
          targetAcc.account_type === "credit_card"
            ? {
                balance:
                  Math.round((targetAcc.balance + tx.amount) * 100) / 100,
                cycle_paid_amount: Math.max(
                  Math.round((targetAcc.cycle_paid_amount - tx.amount) * 100) /
                    100,
                  0
                ),
              }
            : {
                balance:
                  Math.round((targetAcc.balance - tx.amount) * 100) / 100,
              };
        ops.push(
          supabase
            .from("accounts")
            .update(patch)
            .eq("id", targetAcc.id)
            .eq("user_id", user.id)
        );
      }

      await Promise.all(ops);
      return { ok: true, message: "İşlem silindi." };
    },
    [user, supabase, commitWorkspace]
  );

  const recordCardPayment: AppDataContextValue["recordCardPayment"] =
    useCallback(
      async (input) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const liveAccounts = workspaceRef.current.accounts;
        const card = liveAccounts.find((a) => a.id === input.cardId);
        if (!card) return { ok: false, message: "Kart bulunamadı." };

        const sourceAcc = input.fromAccountId
          ? liveAccounts.find((a) => a.id === input.fromAccountId)
          : null;

        const nextCardBal = Math.max(
          Math.round((card.balance - input.amount) * 100) / 100,
          0
        );
        const nextCardPaid =
          Math.round((card.cycle_paid_amount + input.amount) * 100) / 100;
        const nextSourceBal = sourceAcc
          ? Math.round((sourceAcc.balance - input.amount) * 100) / 100
          : 0;

        const { data: inserted, error } = await supabase
          .from("transactions")
          .insert({
            user_id: user.id,
            account_id: sourceAcc ? sourceAcc.id : card.id,
            to_account_id: sourceAcc ? card.id : null,
            type: "payment",
            title: `${card.name} Ödemesi`,
            note: input.note?.trim() || "Kart ödemesi",
            amount: input.amount,
            signed_delta: -input.amount,
            transaction_date: input.paymentDate,
            currency,
          })
          .select("*")
          .single();

        if (error || !inserted) {
          return { ok: false, message: "Ödeme kaydedilemedi." };
        }

        commitWorkspace((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) => {
            if (a.id === card.id) {
              return {
                ...a,
                balance: nextCardBal,
                cycle_paid_amount: nextCardPaid,
              };
            }
            if (sourceAcc && a.id === sourceAcc.id) {
              return { ...a, balance: nextSourceBal };
            }
            return a;
          }),
          transactions: [
            normalizeTx(inserted as TransactionRow),
            ...prev.transactions,
          ],
        }));

        const ops: PromiseLike<unknown>[] = [
          supabase
            .from("accounts")
            .update({ balance: nextCardBal, cycle_paid_amount: nextCardPaid })
            .eq("id", card.id)
            .eq("user_id", user.id),
        ];
        if (sourceAcc) {
          ops.push(
            supabase
              .from("accounts")
              .update({ balance: nextSourceBal })
              .eq("id", sourceAcc.id)
              .eq("user_id", user.id)
          );
        }
        await Promise.all(ops);

        return { ok: true, message: "Ödeme işlendi." };
      },
      [user, supabase, currency, commitWorkspace]
    );

  const reconcileAccount = useCallback(
    async (
      accountId: string,
      targetBalance: number
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const acc = workspaceRef.current.accounts.find((a) => a.id === accountId);
      if (!acc) return { ok: false, message: "Hesap bulunamadı." };

      const target =
        acc.account_type === "credit_card"
          ? Math.abs(targetBalance)
          : targetBalance;
      const diff = Math.round((target - acc.balance) * 100) / 100;

      const { data: inserted, error } = await supabase
        .from("transactions")
        .insert({
          user_id: user.id,
          account_id: acc.id,
          type: "reconciliation",
          title: "Genel",
          note: "Hesap mutabakatı",
          amount: Math.abs(diff),
          signed_delta: diff,
          transaction_date: getTodayIsoDate(),
          currency,
        })
        .select("*")
        .single();

      if (error || !inserted) {
        return { ok: false, message: "Mutabakat kaydedilemedi." };
      }

      commitWorkspace((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === acc.id ? { ...a, balance: target } : a
        ),
        transactions: [
          normalizeTx(inserted as TransactionRow),
          ...prev.transactions,
        ],
      }));

      await supabase
        .from("accounts")
        .update({ balance: target })
        .eq("id", acc.id)
        .eq("user_id", user.id);

      return { ok: true, message: "Hesap bakiyesi eşitlendi." };
    },
    [user, supabase, currency, commitWorkspace]
  );

  const upsertBudget = useCallback(
    async (
      categoryId: string,
      monthlyLimit: number
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const { data: saved, error } = await supabase
        .from("category_budgets")
        .upsert(
          {
            user_id: user.id,
            category_id: categoryId,
            monthly_limit: monthlyLimit,
          },
          { onConflict: "user_id,category_id" }
        )
        .select("*")
        .single();

      if (error || !saved) {
        return { ok: false, message: "Bütçe kaydedilemedi." };
      }

      const norm: CategoryBudgetRow = {
        ...(saved as CategoryBudgetRow),
        monthly_limit: Number((saved as CategoryBudgetRow).monthly_limit),
      };

      commitWorkspace((prev) => ({
        ...prev,
        budgets: [
          ...prev.budgets.filter((b) => b.category_id !== categoryId),
          norm,
        ],
      }));

      return { ok: true, message: "Bütçe kaydedildi." };
    },
    [user, supabase, commitWorkspace]
  );

  const deleteBudget = useCallback(
    async (budgetId: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      commitWorkspace((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== budgetId),
      }));
      await supabase
        .from("category_budgets")
        .delete()
        .eq("id", budgetId)
        .eq("user_id", user.id);
      return { ok: true, message: "Bütçe kaldırıldı." };
    },
    [user, supabase, commitWorkspace]
  );

  const createCategory = useCallback(
    async (name: string, color: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const { data: created, error } = await supabase
        .from("expense_categories")
        .insert({
          user_id: user.id,
          name: name.trim(),
          color,
          icon: "tag",
          is_default: false,
        })
        .select("*")
        .single();

      if (error || !created) {
        return {
          ok: false,
          message:
            error?.code === "23505"
              ? "Bu isimde kategori zaten var."
              : "Kategori eklenemedi.",
        };
      }

      commitWorkspace((prev) => ({
        ...prev,
        categories: [...prev.categories, created as ExpenseCategoryRow],
      }));
      return { ok: true, message: "Kategori eklendi." };
    },
    [user, supabase, commitWorkspace]
  );

  const deleteCategory = useCallback(
    async (categoryId: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      commitWorkspace((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }));
      await supabase
        .from("expense_categories")
        .delete()
        .eq("id", categoryId)
        .eq("user_id", user.id);
      return { ok: true, message: "Kategori silindi." };
    },
    [user, supabase, commitWorkspace]
  );

  const createInstallmentPlan: AppDataContextValue["createInstallmentPlan"] =
    useCallback(
      async (input) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const count = Math.min(Math.max(Math.round(input.installmentCount), 2), 120);
        const alreadyPaid = Math.min(
          Math.max(Math.round(input.alreadyPaidCount), 0),
          count - 1
        );
        const baseMonthly = Math.floor((input.totalAmount / count) * 100) / 100;
        const lastMonthly =
          Math.round((input.totalAmount - baseMonthly * (count - 1)) * 100) /
          100;

        // İlk ödenmemiş taksit tarihine göre tüm seriyi hizala
        const seriesFirstDue = addMonthsIsoDate(input.firstDueDate, -alreadyPaid);
        const endDate = addMonthsIsoDate(seriesFirstDue, count - 1);
        const label = input.accountLabel
          ? `${input.description.trim()} · ${input.accountLabel}`
          : input.description.trim();

        const { data: plan, error: planErr } = await supabase
          .from("installment_plans")
          .insert({
            user_id: user.id,
            credit_card_id: null,
            description: label,
            total_amount: input.totalAmount,
            installment_count: count,
            monthly_amount: baseMonthly,
            start_date: input.startDate,
            first_due_date: seriesFirstDue,
            end_date: endDate,
            currency,
            status: "active",
          })
          .select("*")
          .single();

        if (planErr || !plan) {
          return { ok: false, message: "Taksit planı oluşturulamadı." };
        }

        const rows = Array.from({ length: count }, (_, idx) => {
          const isPaid = idx < alreadyPaid;
          return {
            user_id: user.id,
            plan_id: (plan as InstallmentPlanRow).id,
            installment_number: idx + 1,
            due_date: addMonthsIsoDate(seriesFirstDue, idx),
            amount: idx === count - 1 ? lastMonthly : baseMonthly,
            is_paid: isPaid,
            paid_at: isPaid ? new Date().toISOString() : null,
          };
        });

        const { data: insertedRows, error: rowsErr } = await supabase
          .from("installment_payments")
          .insert(rows)
          .select("*");

        if (rowsErr || !insertedRows) {
          await supabase
            .from("installment_plans")
            .delete()
            .eq("id", (plan as InstallmentPlanRow).id);
          return { ok: false, message: "Taksit satırları kaydedilemedi." };
        }

        const targetAcc = input.accountId
          ? workspaceRef.current.accounts.find((a) => a.id === input.accountId)
          : input.accountLabel
            ? workspaceRef.current.accounts.find(
                (a) => a.name === input.accountLabel
              )
            : undefined;

        const firstUnpaidRow = rows.find((r) => !r.is_paid);
        const monthlyInstallmentAmount = firstUnpaidRow
          ? Math.round(firstUnpaidRow.amount * 100) / 100
          : 0;

        let nextTargetBal: number | null = null;
        let insertedInstallmentTx: TransactionRow | null = null;
        if (targetAcc && firstUnpaidRow && monthlyInstallmentAmount > 0) {
          nextTargetBal =
            targetAcc.account_type === "credit_card"
              ? Math.round(
                  (targetAcc.balance + monthlyInstallmentAmount) * 100
                ) / 100
              : Math.round(
                  (targetAcc.balance - monthlyInstallmentAmount) * 100
                ) / 100;

          const txDelta =
            targetAcc.account_type === "credit_card"
              ? monthlyInstallmentAmount
              : -monthlyInstallmentAmount;

          const [, txRes] = await Promise.all([
            supabase
              .from("accounts")
              .update({ balance: nextTargetBal })
              .eq("id", targetAcc.id)
              .eq("user_id", user.id),
            supabase
              .from("transactions")
              .insert({
                user_id: user.id,
                account_id: targetAcc.id,
                category_id: null,
                type: "expense",
                title: `${input.description.trim()} (${firstUnpaidRow.installment_number}/${count} Taksit)`,
                note: `Aylık taksit · Toplam ${count} ay`,
                amount: monthlyInstallmentAmount,
                signed_delta: txDelta,
                transaction_date: input.startDate,
                currency,
              })
              .select("*")
              .single(),
          ]);

          if (txRes.data) {
            insertedInstallmentTx = normalizeTx(txRes.data as TransactionRow);
          }
        }

        commitWorkspace((prev) => ({
          ...prev,
          accounts:
            targetAcc && nextTargetBal !== null
              ? prev.accounts.map((a) =>
                  a.id === targetAcc.id ? { ...a, balance: nextTargetBal } : a
                )
              : prev.accounts,
          transactions: insertedInstallmentTx
            ? [insertedInstallmentTx, ...prev.transactions]
            : prev.transactions,
          installmentPlans: [
            ...prev.installmentPlans,
            {
              ...(plan as InstallmentPlanRow),
              total_amount: Number((plan as InstallmentPlanRow).total_amount),
              monthly_amount: Number(
                (plan as InstallmentPlanRow).monthly_amount
              ),
            },
          ],
          installmentPayments: [
            ...prev.installmentPayments,
            ...(insertedRows as InstallmentPaymentRow[]).map((r) => ({
              ...r,
              amount: Number(r.amount),
            })),
          ],
        }));

        return {
          ok: true,
          message:
            targetAcc && monthlyInstallmentAmount > 0
              ? `${count} taksitlik plan eklendi ve bu ayki taksit (${targetAcc.name}) işlendi.`
              : `${count} taksitlik ödeme planı eklendi.`,
        };
      },
      [user, supabase, currency, commitWorkspace]
    );

  const updateInstallmentPlan: AppDataContextValue["updateInstallmentPlan"] =
    useCallback(
      async (planId, input) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const live = workspaceRef.current;
        const existing = live.installmentPlans.find((p) => p.id === planId);
        if (!existing) return { ok: false, message: "Taksit planı bulunamadı." };

        const count = Math.min(Math.max(Math.round(input.installmentCount), 2), 120);
        const alreadyPaid = Math.min(
          Math.max(Math.round(input.alreadyPaidCount), 0),
          count - 1
        );
        const baseMonthly = Math.floor((input.totalAmount / count) * 100) / 100;
        const lastMonthly =
          Math.round((input.totalAmount - baseMonthly * (count - 1)) * 100) /
          100;
        const seriesFirstDue = addMonthsIsoDate(
          input.firstDueDate,
          -alreadyPaid
        );
        const endDate = addMonthsIsoDate(seriesFirstDue, count - 1);

        // Eski bağlı kartı tespit et
        const oldSepIdx = existing.description.lastIndexOf(" · ");
        const oldLinkedName =
          oldSepIdx !== -1 ? existing.description.slice(oldSepIdx + 3).trim() : "";
        const oldAcc = oldLinkedName
          ? live.accounts.find((a) => a.name === oldLinkedName)
          : undefined;
        const oldBaseDesc =
          oldAcc && oldSepIdx !== -1
            ? existing.description.slice(0, oldSepIdx).trim()
            : existing.description.trim();

        // Yeni seçilen kartı tespit et
        const hasAccountSelection =
          input.accountId !== undefined || input.accountLabel !== undefined;
        const newAcc = hasAccountSelection
          ? input.accountId
            ? live.accounts.find((a) => a.id === input.accountId)
            : input.accountLabel
              ? live.accounts.find((a) => a.name === input.accountLabel)
              : undefined
          : oldAcc;

        let baseDesc = input.description.trim();
        if (oldAcc && baseDesc.endsWith(` · ${oldAcc.name}`)) {
          baseDesc = baseDesc.slice(0, -(` · ${oldAcc.name}`).length).trim();
        }
        if (newAcc && baseDesc.endsWith(` · ${newAcc.name}`)) {
          baseDesc = baseDesc.slice(0, -(` · ${newAcc.name}`).length).trim();
        }
        const finalDesc = newAcc ? `${baseDesc} · ${newAcc.name}` : baseDesc;

        const { data: updatedPlan, error: planErr } = await supabase
          .from("installment_plans")
          .update({
            description: finalDesc,
            total_amount: input.totalAmount,
            installment_count: count,
            monthly_amount: baseMonthly,
            first_due_date: seriesFirstDue,
            end_date: endDate,
            status: "active",
          })
          .eq("id", planId)
          .eq("user_id", user.id)
          .select("*")
          .single();

        if (planErr || !updatedPlan) {
          return { ok: false, message: "Taksit planı güncellenemedi." };
        }

        await supabase
          .from("installment_payments")
          .delete()
          .eq("plan_id", planId)
          .eq("user_id", user.id);

        const rows = Array.from({ length: count }, (_, idx) => {
          const isPaid = idx < alreadyPaid;
          return {
            user_id: user.id,
            plan_id: planId,
            installment_number: idx + 1,
            due_date: addMonthsIsoDate(seriesFirstDue, idx),
            amount: idx === count - 1 ? lastMonthly : baseMonthly,
            is_paid: isPaid,
            paid_at: isPaid ? new Date().toISOString() : null,
          };
        });

        const { data: insertedRows, error: rowsErr } = await supabase
          .from("installment_payments")
          .insert(rows)
          .select("*");

        if (rowsErr || !insertedRows) {
          return { ok: false, message: "Taksit satırları güncellenemedi." };
        }

        // Kart / hesap değiştiyse bakiye ve ilgili taksit işlemlerini aktar
        const accountChanged = (oldAcc?.id ?? null) !== (newAcc?.id ?? null);
        const balanceOverrides = new Map<string, number>();
        const updatedTxMap = new Map<string, TransactionRow>();
        const deletedTxIds = new Set<string>();
        let newlyInsertedTx: TransactionRow | null = null;

        if (accountChanged) {
          const matchingTxs =
            oldAcc && oldBaseDesc
              ? live.transactions.filter(
                  (t) =>
                    t.account_id === oldAcc.id &&
                    t.type === "expense" &&
                    (t.note.startsWith("Aylık taksit") ||
                      t.note.startsWith("Taksitli alışveriş")) &&
                    t.title.startsWith(oldBaseDesc)
                )
              : [];

          const transferAmount =
            matchingTxs.length > 0
              ? Math.round(
                  matchingTxs.reduce((s, t) => s + Number(t.amount || 0), 0) *
                    100
                ) / 100
              : 0;

          const dbOps: PromiseLike<unknown>[] = [];

          // 1. Eski karttan işlenen tutarı geri al
          if (oldAcc && transferAmount > 0) {
            const nextOldBal =
              oldAcc.account_type === "credit_card"
                ? Math.max(
                    Math.round((oldAcc.balance - transferAmount) * 100) / 100,
                    0
                  )
                : Math.round((oldAcc.balance + transferAmount) * 100) / 100;
            balanceOverrides.set(oldAcc.id, nextOldBal);
            dbOps.push(
              supabase
                .from("accounts")
                .update({ balance: nextOldBal })
                .eq("id", oldAcc.id)
                .eq("user_id", user.id)
            );
          }

          if (newAcc && matchingTxs.length > 0 && transferAmount > 0) {
            // 2a. Mevcut taksit işlemlerini yeni karta taşı
            const nextNewBal =
              newAcc.account_type === "credit_card"
                ? Math.round((newAcc.balance + transferAmount) * 100) / 100
                : Math.round((newAcc.balance - transferAmount) * 100) / 100;
            balanceOverrides.set(newAcc.id, nextNewBal);
            dbOps.push(
              supabase
                .from("accounts")
                .update({ balance: nextNewBal })
                .eq("id", newAcc.id)
                .eq("user_id", user.id)
            );

            for (const tx of matchingTxs) {
              const nextDelta =
                newAcc.account_type === "credit_card"
                  ? Number(tx.amount)
                  : -Number(tx.amount);
              const nextTitle =
                oldBaseDesc && tx.title.startsWith(oldBaseDesc)
                  ? `${baseDesc}${tx.title.slice(oldBaseDesc.length)}`
                  : tx.title;
              updatedTxMap.set(tx.id, {
                ...tx,
                account_id: newAcc.id,
                title: nextTitle,
                signed_delta: nextDelta,
              });
              dbOps.push(
                supabase
                  .from("transactions")
                  .update({
                    account_id: newAcc.id,
                    title: nextTitle,
                    signed_delta: nextDelta,
                  })
                  .eq("id", tx.id)
                  .eq("user_id", user.id)
              );
            }
          } else if (!newAcc && matchingTxs.length > 0) {
            // 2b. Kart bağlantısı kaldırıldıysa eski karttaki taksit işlemini sil
            for (const tx of matchingTxs) {
              deletedTxIds.add(tx.id);
              dbOps.push(
                supabase
                  .from("transactions")
                  .delete()
                  .eq("id", tx.id)
                  .eq("user_id", user.id)
              );
            }
          } else if (newAcc && matchingTxs.length === 0) {
            // 2c. Daha önce kart bağlı değilken yeni kart seçildiyse sıradaki aylık taksiti işle
            const firstUnpaidRow = rows.find((r) => !r.is_paid);
            const monthlyAmt = firstUnpaidRow
              ? Math.round(firstUnpaidRow.amount * 100) / 100
              : 0;
            if (firstUnpaidRow && monthlyAmt > 0) {
              const nextNewBal =
                newAcc.account_type === "credit_card"
                  ? Math.round((newAcc.balance + monthlyAmt) * 100) / 100
                  : Math.round((newAcc.balance - monthlyAmt) * 100) / 100;
              const txDelta =
                newAcc.account_type === "credit_card"
                  ? monthlyAmt
                  : -monthlyAmt;
              balanceOverrides.set(newAcc.id, nextNewBal);
              dbOps.push(
                supabase
                  .from("accounts")
                  .update({ balance: nextNewBal })
                  .eq("id", newAcc.id)
                  .eq("user_id", user.id)
              );
              const txRes = await supabase
                .from("transactions")
                .insert({
                  user_id: user.id,
                  account_id: newAcc.id,
                  category_id: null,
                  type: "expense",
                  title: `${baseDesc} (${firstUnpaidRow.installment_number}/${count} Taksit)`,
                  note: `Aylık taksit · Toplam ${count} ay`,
                  amount: monthlyAmt,
                  signed_delta: txDelta,
                  transaction_date: existing.start_date || getTodayIsoDate(),
                  currency,
                })
                .select("*")
                .single();
              if (txRes.data) {
                newlyInsertedTx = normalizeTx(txRes.data as TransactionRow);
              }
            }
          }

          if (dbOps.length > 0) {
            await Promise.all(dbOps);
          }
        }

        commitWorkspace((prev) => ({
          ...prev,
          accounts:
            balanceOverrides.size > 0
              ? prev.accounts.map((a) =>
                  balanceOverrides.has(a.id)
                    ? { ...a, balance: balanceOverrides.get(a.id)! }
                    : a
                )
              : prev.accounts,
          transactions: (() => {
            let next = prev.transactions;
            if (deletedTxIds.size > 0) {
              next = next.filter((t) => !deletedTxIds.has(t.id));
            }
            if (updatedTxMap.size > 0) {
              next = next.map((t) => updatedTxMap.get(t.id) ?? t);
            }
            if (newlyInsertedTx) {
              next = [newlyInsertedTx, ...next];
            }
            return next;
          })(),
          installmentPlans: prev.installmentPlans.map((pl) =>
            pl.id === planId
              ? {
                  ...(updatedPlan as InstallmentPlanRow),
                  total_amount: Number(
                    (updatedPlan as InstallmentPlanRow).total_amount
                  ),
                  monthly_amount: Number(
                    (updatedPlan as InstallmentPlanRow).monthly_amount
                  ),
                }
              : pl
          ),
          installmentPayments: [
            ...prev.installmentPayments.filter((p) => p.plan_id !== planId),
            ...(insertedRows as InstallmentPaymentRow[]).map((r) => ({
              ...r,
              amount: Number(r.amount),
            })),
          ],
        }));

        return {
          ok: true,
          message:
            accountChanged && newAcc
              ? `Taksit planı güncellendi ve ${newAcc.name} hesabına aktarıldı.`
              : "Taksit planı güncellendi.",
        };
      },
      [user, supabase, currency, commitWorkspace]
    );

  const toggleInstallmentPayment = useCallback(
    async (
      paymentId: string,
      planId: string,
      markAsPaid: boolean
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };
      const paidAt = markAsPaid ? new Date().toISOString() : null;

      const live = workspaceRef.current;
      const targetPlan = live.installmentPlans.find((pl) => pl.id === planId);
      const targetPayment = live.installmentPayments.find(
        (p) => p.id === paymentId
      );
      const sepIdx = targetPlan ? targetPlan.description.lastIndexOf(" · ") : -1;
      const linkedName =
        targetPlan && sepIdx !== -1
          ? targetPlan.description.slice(sepIdx + 3).trim()
          : "";
      const linkedAcc = linkedName
        ? live.accounts.find((a) => a.name === linkedName)
        : undefined;

      let nextLinkedBal: number | null = null;
      if (linkedAcc && targetPayment && targetPayment.is_paid !== markAsPaid) {
        const amt = Number(targetPayment.amount) || 0;
        if (linkedAcc.account_type === "credit_card") {
          nextLinkedBal = markAsPaid
            ? Math.max(Math.round((linkedAcc.balance - amt) * 100) / 100, 0)
            : Math.round((linkedAcc.balance + amt) * 100) / 100;
        } else {
          nextLinkedBal = markAsPaid
            ? Math.round((linkedAcc.balance + amt) * 100) / 100
            : Math.round((linkedAcc.balance - amt) * 100) / 100;
        }
      }

      const remainingAfterToggle = live.installmentPayments.filter((p) => {
        if (p.plan_id !== planId) return false;
        const isPaid = p.id === paymentId ? markAsPaid : p.is_paid;
        return !isPaid;
      }).length;
      const nextStatus: "active" | "completed" =
        remainingAfterToggle === 0 ? "completed" : "active";

      // Anında (0ms) optimist güncelleme
      commitWorkspace((prev) => {
        const nextPayments = prev.installmentPayments.map((p) =>
          p.id === paymentId ? { ...p, is_paid: markAsPaid, paid_at: paidAt } : p
        );
        const remainingForPlan = nextPayments.filter(
          (p) => p.plan_id === planId && !p.is_paid
        ).length;
        const computedStatus: "active" | "completed" =
          remainingForPlan === 0 ? "completed" : "active";

        return {
          ...prev,
          accounts:
            linkedAcc && nextLinkedBal !== null
              ? prev.accounts.map((a) =>
                  a.id === linkedAcc.id ? { ...a, balance: nextLinkedBal } : a
                )
              : prev.accounts,
          installmentPayments: nextPayments,
          installmentPlans: prev.installmentPlans.map((pl) =>
            pl.id === planId ? { ...pl, status: computedStatus } : pl
          ),
        };
      });

      const ops: PromiseLike<unknown>[] = [
        supabase
          .from("installment_payments")
          .update({ is_paid: markAsPaid, paid_at: paidAt })
          .eq("id", paymentId)
          .eq("user_id", user.id),
        supabase
          .from("installment_plans")
          .update({ status: nextStatus })
          .eq("id", planId)
          .eq("user_id", user.id),
      ];
      if (linkedAcc && nextLinkedBal !== null) {
        ops.push(
          supabase
            .from("accounts")
            .update({ balance: nextLinkedBal })
            .eq("id", linkedAcc.id)
            .eq("user_id", user.id)
        );
      }
      await Promise.all(ops);

      return {
        ok: true,
        message: markAsPaid ? "Taksit ödendi işaretlendi." : "Ödeme geri alındı.",
      };
    },
    [user, supabase, commitWorkspace]
  );

  const deleteInstallmentPlan = useCallback(
    async (planId: string): Promise<MutationResult> => {
      if (!user) return { ok: false, message: "Oturum bulunamadı." };

      const live = workspaceRef.current;
      const targetPlan = live.installmentPlans.find((p) => p.id === planId);

      const sepIdx = targetPlan ? targetPlan.description.lastIndexOf(" · ") : -1;
      const linkedName =
        targetPlan && sepIdx !== -1
          ? targetPlan.description.slice(sepIdx + 3).trim()
          : "";
      const linkedAcc = linkedName
        ? live.accounts.find((a) => a.name === linkedName)
        : undefined;

      const baseDesc =
        targetPlan && sepIdx !== -1
          ? targetPlan.description.slice(0, sepIdx).trim()
          : targetPlan?.description.trim() ?? "";

      const matchingTxs =
        linkedAcc && baseDesc
          ? live.transactions.filter(
              (t) =>
                t.account_id === linkedAcc.id &&
                t.type === "expense" &&
                (t.note.startsWith("Aylık taksit") ||
                  t.note.startsWith("Taksitli alışveriş")) &&
                t.title.startsWith(baseDesc)
            )
          : [];
      const matchingTxIds = new Set(matchingTxs.map((t) => t.id));
      const revertAmount =
        matchingTxs.length > 0
          ? Math.round(
              matchingTxs.reduce((s, t) => s + Number(t.amount || 0), 0) * 100
            ) / 100
          : 0;

      let nextLinkedBal: number | null = null;
      if (linkedAcc && revertAmount > 0) {
        nextLinkedBal =
          linkedAcc.account_type === "credit_card"
            ? Math.max(
                Math.round((linkedAcc.balance - revertAmount) * 100) / 100,
                0
              )
            : Math.round((linkedAcc.balance + revertAmount) * 100) / 100;
      }

      commitWorkspace((prev) => ({
        ...prev,
        accounts:
          linkedAcc && nextLinkedBal !== null
            ? prev.accounts.map((a) =>
                a.id === linkedAcc.id ? { ...a, balance: nextLinkedBal } : a
              )
            : prev.accounts,
        transactions:
          matchingTxIds.size > 0
            ? prev.transactions.filter((t) => !matchingTxIds.has(t.id))
            : prev.transactions,
        installmentPlans: prev.installmentPlans.filter((p) => p.id !== planId),
        installmentPayments: prev.installmentPayments.filter(
          (p) => p.plan_id !== planId
        ),
      }));

      const ops: PromiseLike<unknown>[] = [
        supabase
          .from("installment_plans")
          .delete()
          .eq("id", planId)
          .eq("user_id", user.id),
      ];
      for (const mtx of matchingTxs) {
        ops.push(
          supabase
            .from("transactions")
            .delete()
            .eq("id", mtx.id)
            .eq("user_id", user.id)
        );
      }
      if (linkedAcc && nextLinkedBal !== null) {
        ops.push(
          supabase
            .from("accounts")
            .update({ balance: nextLinkedBal })
            .eq("id", linkedAcc.id)
            .eq("user_id", user.id)
        );
      }
      await Promise.all(ops);

      return {
        ok: true,
        message:
          linkedAcc && revertAmount > 0
            ? `Taksit planı silindi ve ${linkedAcc.name} bakiyesinden düşüldü.`
            : "Taksit planı silindi.",
      };
    },
    [user, supabase, commitWorkspace]
  );

  const toggleFavoriteTeam: AppDataContextValue["toggleFavoriteTeam"] =
    useCallback(
      async (team) => {
        if (!user) return { ok: false, message: "Oturum bulunamadı." };
        const existing = workspace.favoriteTeams.find(
          (f) => f.external_team_id === team.id
        );

        if (existing) {
          commitWorkspace((prev) => ({
            ...prev,
            favoriteTeams: prev.favoriteTeams.filter(
              (f) => f.external_team_id !== team.id
            ),
          }));
          const { error } = await supabase
            .from("favorite_teams")
            .delete()
            .eq("user_id", user.id)
            .eq("external_team_id", team.id);
          if (error) {
            await fetchWorkspace(user.id);
            return { ok: false, message: "Favori takım kaldırılamadı." };
          }
          return { ok: true, message: `${team.name} favorilerden kaldırıldı.` };
        }

        const optimisticRow: FavoriteTeamRow = {
          id: `temp_${team.id}`,
          user_id: user.id,
          provider: "espn",
          external_team_id: team.id,
          team_name: team.name,
          team_logo_url: team.logo,
          league_name: team.leagueName,
          created_at: new Date().toISOString(),
        };

        commitWorkspace((prev) => ({
          ...prev,
          favoriteTeams: [...prev.favoriteTeams, optimisticRow],
        }));

        const { data: inserted, error } = await supabase
          .from("favorite_teams")
          .insert({
            user_id: user.id,
            provider: "espn",
            external_team_id: team.id,
            team_name: team.name,
            team_logo_url: team.logo,
            league_name: team.leagueName,
          })
          .select("*")
          .single();

        if (error || !inserted) {
          await fetchWorkspace(user.id);
          return { ok: false, message: "Favori takım kaydedilemedi." };
        }

        commitWorkspace((prev) => ({
          ...prev,
          favoriteTeams: prev.favoriteTeams.map((f) =>
            f.external_team_id === team.id ? (inserted as FavoriteTeamRow) : f
          ),
        }));

        return { ok: true, message: `${team.name} favorilere eklendi.` };
      },
      [user, workspace.favoriteTeams, supabase, commitWorkspace, fetchWorkspace]
    );

  // Taksit planlarını ödeme satırlarıyla zenginleştir
  const installmentPlans: FullInstallmentPlan[] = useMemo(() => {
    const byPlan = new Map<string, InstallmentPaymentRow[]>();
    for (const p of workspace.installmentPayments) {
      const list = byPlan.get(p.plan_id) ?? [];
      list.push(p);
      byPlan.set(p.plan_id, list);
    }

    return workspace.installmentPlans.map((plan) => {
      const payments = (byPlan.get(plan.id) ?? []).sort(
        (a, b) => a.installment_number - b.installment_number
      );
      const paidCount = payments.filter((p) => p.is_paid).length;
      const unpaid = payments.filter((p) => !p.is_paid);
      const remainingDebt =
        Math.round(unpaid.reduce((s, p) => s + p.amount, 0) * 100) / 100;

      return {
        ...plan,
        payments,
        paidCount,
        remainingCount: unpaid.length,
        remainingDebt,
        nextUnpaidDate: unpaid[0]?.due_date ?? null,
      };
    });
  }, [workspace.installmentPlans, workspace.installmentPayments]);

  const syncOfflineQueue = useCallback(async (): Promise<number> => {
    if (
      !user ||
      (typeof navigator !== "undefined" && !navigator.onLine) ||
      isSyncingOffline
    ) {
      return 0;
    }
    const queue = getOfflineQueue();
    if (queue.length === 0) return 0;

    setIsSyncingOffline(true);
    let syncedCount = 0;
    try {
      for (const item of queue) {
        if (item.kind === "todo") {
          const newItem: TodoItem = {
            id:
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `todo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            listType: item.payload.listType,
            title: item.payload.title,
            dueDate: item.payload.dueDate ?? null,
            dueTime: item.payload.dueTime ?? null,
            isDone: false,
            createdAt: item.createdAt,
            doneAt: null,
          };
          const nextTodos = [
            newItem,
            ...todos.filter((t) => t.title !== item.payload.title),
          ];
          await persistLayoutPatch({ todos: nextTodos });
          removeOfflineQueueItem(item.id);
          syncedCount += 1;
        } else if (item.kind === "transaction") {
          const res = await createTransaction(item.payload);
          if (res.ok) {
            removeOfflineQueueItem(item.id);
            syncedCount += 1;
          }
        }
      }
      if (syncedCount > 0) {
        await fetchWorkspace(user.id);
      }
    } finally {
      setIsSyncingOffline(false);
    }
    return syncedCount;
  }, [
    user,
    isSyncingOffline,
    todos,
    persistLayoutPatch,
    createTransaction,
    fetchWorkspace,
  ]);

  useEffect(() => {
    if (!user || !isOnline) return;
    if (getOfflineQueue().length === 0) return;
    const timer = window.setTimeout(() => {
      void syncOfflineQueue();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, isOnline, syncOfflineQueue]);

  const restoreBackupPayload: AppDataContextValue["restoreBackupPayload"] =
    useCallback(
      async (patch) => {
        if (!user) return { restoredAccounts: 0, restoredCategories: 0 };
        const layoutPatch: Parameters<typeof persistLayoutPatch>[0] = {};
        if (patch.todos) layoutPatch.todos = patch.todos;
        if (patch.shiftSchedules) {
          layoutPatch.shiftSchedules = patch.shiftSchedules;
        }
        if (patch.shiftSettings) layoutPatch.shiftSettings = patch.shiftSettings;
        if (patch.chiefSchedules) {
          layoutPatch.chiefSchedules = patch.chiefSchedules;
        }
        if (patch.holdings) layoutPatch.holdings = patch.holdings;
        if (patch.recurringTemplates) {
          layoutPatch.recurringTemplates = patch.recurringTemplates;
        }
        if (patch.personDebts) {
          layoutPatch.personDebts = patch.personDebts;
        }
        if (patch.cards) layoutPatch.cards = patch.cards;

        if (Object.keys(layoutPatch).length > 0) {
          await persistLayoutPatch(layoutPatch);
        }
        if (patch.theme) {
          await updateTheme(patch.theme);
        }
        if (typeof patch.cycleStartDay === "number") {
          await updateCycleStartDay(patch.cycleStartDay);
        }

        let restoredCategories = 0;
        if (Array.isArray(patch.categories) && patch.categories.length > 0) {
          const existingCatNames = new Set(
            workspaceRef.current.categories.map((c) =>
              c.name.trim().toLowerCase()
            )
          );
          for (const cat of patch.categories) {
            const clean = cat.name?.trim();
            if (!clean || existingCatNames.has(clean.toLowerCase())) continue;
            const res = await createCategory(clean, cat.color || "#2563eb");
            if (res.ok) {
              existingCatNames.add(clean.toLowerCase());
              restoredCategories += 1;
            }
          }
        }

        let restoredAccounts = 0;
        if (Array.isArray(patch.accounts) && patch.accounts.length > 0) {
          const existingAccNames = new Set(
            workspaceRef.current.accounts.map((a) =>
              a.name.trim().toLowerCase()
            )
          );
          for (const acc of patch.accounts) {
            const clean = acc.name?.trim();
            if (!clean || existingAccNames.has(clean.toLowerCase())) continue;
            const res = await createAccount({
              name: clean,
              accountType: acc.account_type || "bank",
              icon: acc.icon || "wallet",
              color: acc.color || "#2563eb",
              balance: Number(acc.balance) || 0,
              creditLimit: Number(acc.credit_limit) || 0,
              statementDay: Number(acc.statement_day) || 15,
              dueDay: Number(acc.due_day) || 24,
              cycleStatementTotal: Number(acc.cycle_statement_total) || 0,
              isFavorite: Boolean(acc.is_favorite),
            });
            if (res.ok) {
              existingAccNames.add(clean.toLowerCase());
              restoredAccounts += 1;
            }
          }
        }

        await fetchWorkspace(user.id);
        return { restoredAccounts, restoredCategories };
      },
      [
        user,
        persistLayoutPatch,
        updateTheme,
        updateCycleStartDay,
        createCategory,
        createAccount,
        fetchWorkspace,
      ]
    );

  const value: AppDataContextValue = {
    user,
    profile: workspace.profile,
    locations: workspace.locations,
    favoriteTeams: workspace.favoriteTeams,
    accounts: workspace.accounts,
    transactions: workspace.transactions,
    categories: workspace.categories,
    budgets: workspace.budgets,
    installmentPlans,
    accountsSchemaReady: workspace.accountsSchemaReady,
    loading,
    syncing,
    isOnline,
    pendingOfflineCount,
    isSyncingOffline,
    syncOfflineQueue,
    privacyMode,
    setPrivacyMode,
    togglePrivacyMode,
    recurringTemplates,
    saveRecurringTemplates,
    personDebts,
    savePersonDebts,
    restoreBackupPayload,
    currency,
    cycleStartDay,
    visibleModules,
    moduleOrder,
    todos,
    shiftSchedules,
    shiftSettings,
    chiefSchedules,
    holdings,
    refreshAll,
    signOut,
    updateTheme,
    toggleModuleVisibility,
    moveModule,
    reorderModules,
    addTodo,
    toggleTodo,
    deleteTodo,
    clearDoneTodos,
    saveShiftSchedule,
    updateShiftCell,
    deleteShiftSchedule,
    updateShiftSettings,
    saveChiefSchedule,
    setDutyChiefForDate,
    deleteChiefSchedule,
    addHolding,
    updateHolding,
    deleteHolding,
    updateCycleStartDay,
    toggleFavoriteTeam,
    createAccount,
    updateAccount,
    deleteAccount,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    recordCardPayment,
    reconcileAccount,
    upsertBudget,
    deleteBudget,
    createCategory,
    deleteCategory,
    createInstallmentPlan,
    updateInstallmentPlan,
    toggleInstallmentPayment,
    deleteInstallmentPlan,
  };

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData yalnızca AppDataProvider içinde kullanılabilir.");
  }
  return ctx;
}
