"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, TrendingUp, TrendingDown, DollarSign, Download } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { PaginationBar } from "@/components/ui/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

interface WalletData {
  wallet: {
    balance: string;
    revenue: string;
    expenses: string;
    transactions: {
      type: string;
      amount: string;
      description: string | null;
      source?: string;
      isLocked?: boolean;
      creator?: { name: string } | null;
    }[];
    eventExpenses?: { category: string; amount: string; description: string | null }[];
  };
  transactionsMeta?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    hasMore: boolean;
  };
  contributions: { total: number; count: number };
  profitLoss: {
    revenue: number;
    expenses: number;
    balance: number;
    netProfit: number;
    contributionTotal: number;
  };
}

export default function WalletPage() {
  const { t } = useLocale();
  return (
    <div className="space-y-4">
      <AppFamilyNav family="finance" />
      <Suspense fallback={<p className="text-slate-500 py-12 text-center">{t("dashboard.wallet_loading")}</p>}>
        <WalletPageInner />
      </Suspense>
    </div>
  );
}

function WalletPageInner() {
  const { t } = useLocale();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? "overview";
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const [data, setData] = useState<WalletData | null>(null);
  const [expense, setExpense] = useState({ category: "", amount: "", description: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [txPage, setTxPage] = useState(1);
  const TX_PER_PAGE = 10;

  const loadWallet = useCallback(
    async (pageNum = txPage) => {
      if (!eventId) return;
      setLoading(true);
      const res = await fetch(
        `/api/wallet?eventId=${encodeURIComponent(eventId)}&page=${pageNum}&limit=${TX_PER_PAGE}`
      );
      const d = await res.json();
      if (res.ok) setData(d.data);
      else setError(d.error);
      setLoading(false);
    },
    [eventId, txPage]
  );

  useEffect(() => {
    if (eventId) void loadWallet(txPage);
  }, [eventId, txPage, loadWallet]);

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        category: expense.category,
        amount: parseFloat(expense.amount),
        description: expense.description,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setData(d.data);
      setExpense({ category: "", amount: "", description: "" });
      setTxPage(1);
    } else {
      setError(d.error || t("dashboard.wallet_failed"));
    }
  }

  const pl = data?.profitLoss;
  const txMeta = data?.transactionsMeta ?? {
    total: data?.wallet?.transactions?.length ?? 0,
    page: txPage,
    limit: TX_PER_PAGE,
    pages: 1,
    hasMore: false,
  };

  useEffect(() => {
    setTxPage(1);
  }, [eventId]);

  useEffect(() => {
    if (!data?.wallet || view === "overview") return;
    const targetId =
      view === "revenue"
        ? "wallet-revenue"
        : view === "transactions" || view === "payouts"
          ? "wallet-transactions"
          : null;
    if (targetId) {
      requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [view, data?.wallet]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t("dashboard.wallet_title")}</h1>
          <p className="page-subtitle">{t("dashboard.wallet_lede")}</p>
        </div>
        {eventId && (
          <a href={`/api/wallet/export?eventId=${eventId}`} download className="inline-flex">
            <Button variant="outline" size="sm" type="button" className="min-h-[44px] touch-manipulation">
              <Download className="h-4 w-4" /> {t("dashboard.wallet_export")}
            </Button>
          </a>
        )}
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
        </CardContent>
      </Card>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading && eventId && <p className="text-center text-slate-500">{t("dashboard.wallet_loading")}</p>}

      {data?.wallet && (
        <>
          <div id="wallet-revenue" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 scroll-mt-24">
            <Card>
              <CardContent className="p-6 text-center">
                <Wallet className="h-6 w-6 text-brand-600 mx-auto mb-2" />
                <p className="text-2xl font-bold">{formatCurrency(data.wallet.balance)}</p>
                <p className="text-xs text-slate-500">{t("dashboard.wallet_balance")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <TrendingUp className="h-6 w-6 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold">{formatCurrency(data.wallet.revenue)}</p>
                <p className="text-xs text-slate-500">{t("dashboard.wallet_revenue")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <TrendingDown className="h-6 w-6 text-red-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{formatCurrency(data.wallet.expenses)}</p>
                <p className="text-xs text-slate-500">{t("dashboard.wallet_expenses")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <DollarSign
                  className={`h-6 w-6 mx-auto mb-2 ${(pl?.netProfit ?? 0) >= 0 ? "text-green-600" : "text-red-500"}`}
                />
                <p className="text-2xl font-bold">{formatCurrency(pl?.netProfit ?? 0)}</p>
                <p className="text-xs text-slate-500">{t("dashboard.wallet_net")}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.wallet_record")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={addExpense} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t("dashboard.wallet_category")}</Label>
                    <Input
                      value={expense.category}
                      onChange={(e) => setExpense({ ...expense, category: e.target.value })}
                      required
                      disabled={!eventId}
                      placeholder={t("dashboard.wallet_category_ph")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("dashboard.wallet_amount")}</Label>
                    <Input
                      type="number"
                      value={expense.amount}
                      onChange={(e) => setExpense({ ...expense, amount: e.target.value })}
                      required
                      disabled={!eventId}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("dashboard.wallet_description")}</Label>
                    <Input
                      value={expense.description}
                      onChange={(e) => setExpense({ ...expense, description: e.target.value })}
                      disabled={!eventId}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={!eventId}>
                    {t("dashboard.wallet_add")}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card id="wallet-transactions" className="scroll-mt-24">
              <CardHeader>
                <CardTitle className="text-base">{t("dashboard.wallet_recent")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.wallet.transactions.length === 0 ? (
                  <p className="text-center text-slate-500 py-4">{t("dashboard.wallet_empty_tx")}</p>
                ) : (
                  <>
                    {data.wallet.transactions.map((tx, i) => (
                      <div key={i} className="flex justify-between text-sm py-2 border-b gap-2">
                        <div className="min-w-0">
                          <span className="break-words">{tx.description ?? tx.type}</span>
                          <p className="text-xs text-slate-400">
                            {tx.source}
                            {tx.creator?.name ? ` · ${tx.creator.name}` : ""}
                            {tx.isLocked ? ` · ${t("dashboard.wallet_locked")}` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 ${Number(tx.amount) < 0 ? "text-red-600" : "text-green-600"}`}
                        >
                          {formatCurrency(tx.amount)}
                        </span>
                      </div>
                    ))}
                    <PaginationBar
                      page={txMeta.page}
                      pages={txMeta.pages}
                      total={txMeta.total}
                      limit={TX_PER_PAGE}
                      onPageChange={setTxPage}
                      showSummary={txMeta.pages > 1}
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-4 text-sm flex flex-wrap gap-4">
              <span>
                {t("dashboard.wallet_contrib", {
                  amount: formatCurrency(data.contributions.total),
                  n: data.contributions.count,
                })}
              </span>
              {pl && (
                <span>
                  {t("dashboard.wallet_budget", { amount: formatCurrency(pl.netProfit) })}
                </span>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
