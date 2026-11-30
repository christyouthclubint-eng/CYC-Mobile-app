"use client";

import { useCallback, useEffect, useState } from "react";
import { api, downloadCsv } from "../data";
import { Card, CardHeader, EmptyRow, KpiCard, LoadingRows, PageHeader, SecondaryButton, StatusBadge, Table, Tabs, Td, Th, formatDateTime } from "../ui";

type Purpose = "dues" | "orphanage" | "club";
type PaymentStatus = "pending" | "success" | "failed" | "abandoned";
type Payment = {
  id: string;
  reference: string;
  purpose: Purpose;
  amount_naira: number;
  currency: string;
  status: PaymentStatus;
  channel: string | null;
  dues_months: number | null;
  dues_from: string | null;
  paid_at: string | null;
  created_at: string;
  payer_name: string | null;
  payer_email: string | null;
};
type AdminPayments = { items: Payment[]; total: number; totals: { purpose: Purpose; count: number; amount_naira: number }[] };

const PURPOSE_LABEL: Record<Purpose, string> = { dues: "Monthly dues", orphanage: "Orphanage", club: "The club" };
const STATUS_LABEL: Record<PaymentStatus, string> = { success: "Paid", pending: "Pending", failed: "Failed", abandoned: "Not finished" };
const naira = (n: number) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const PAGE = 50;

type TabKey = "all" | Purpose;

/** Dues and gifts paid through Paystack, with totals by purpose. */
export default function Payments() {
  const [tab, setTab] = useState<TabKey>("all");
  const [status, setStatus] = useState<PaymentStatus | "all">("success");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AdminPayments | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const qs = new URLSearchParams({ limit: String(PAGE), offset: String(page * PAGE) });
      if (tab !== "all") qs.set("purpose", tab);
      if (status !== "all") qs.set("status", status);
      setData(await api<AdminPayments>(`payments?${qs}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load payments.");
    }
  }, [tab, status, page]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const totalFor = (p: Purpose) => data?.totals.find((t) => t.purpose === p);
  const grand = (data?.totals ?? []).reduce((n, t) => n + t.amount_naira, 0);

  const exportCsv = () =>
    data &&
    downloadCsv(
      "cyc-payments.csv",
      data.items.map((p) => ({
        Date: p.paid_at ?? p.created_at,
        Payer: p.payer_name ?? "",
        Email: p.payer_email ?? "",
        Purpose: PURPOSE_LABEL[p.purpose],
        Months: p.dues_months ?? "",
        "Amount (NGN)": p.amount_naira,
        Status: STATUS_LABEL[p.status],
        Channel: p.channel ?? "",
        Reference: p.reference,
      })),
    );

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Dues and gifts paid in the app through Paystack. Totals count successful payments only."
        action={<SecondaryButton onClick={exportCsv}>Export CSV</SecondaryButton>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon="heart" label="All successful payments" value={data ? naira(grand) : "—"} />
        {(["dues", "orphanage", "club"] as Purpose[]).map((p) => (
          <KpiCard
            key={p}
            icon={p === "dues" ? "calendar" : p === "orphanage" ? "heart" : "community"}
            label={PURPOSE_LABEL[p]}
            value={data ? naira(totalFor(p)?.amount_naira ?? 0) : "—"}
            note={data ? `${totalFor(p)?.count ?? 0} payments` : undefined}
          />
        ))}
      </div>

      <Card className="p-4 sm:p-5">
        <CardHeader
          title="All payments"
          subtitle={data ? `${data.total.toLocaleString()} matching` : undefined}
          action={
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as PaymentStatus | "all");
                setPage(0);
              }}
              className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
              aria-label="Status"
            >
              <option value="success">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="abandoned">Not finished</option>
              <option value="all">Any status</option>
            </select>
          }
        />
        <div className="mt-4 border-b border-line/70">
          <Tabs<TabKey>
            tabs={[
              { key: "all", label: "All" },
              { key: "dues", label: "Dues" },
              { key: "orphanage", label: "Orphanage" },
              { key: "club", label: "The club" },
            ]}
            value={tab}
            onChange={(k) => {
              setTab(k);
              setPage(0);
            }}
          />
        </div>
        <div className="mt-4">
          <Table minWidth={900}>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Payer</Th>
                <Th>Purpose</Th>
                <Th>Amount</Th>
                <Th>Status</Th>
                <Th>Channel</Th>
                <Th>Reference</Th>
              </tr>
            </thead>
            <tbody>
              {!data && !error ? <LoadingRows cols={7} /> : null}
              {error ? <EmptyRow cols={7} title="Couldn’t load payments" hint={error} /> : null}
              {data && !data.items.length ? <EmptyRow cols={7} title="No payments match." hint="Try another status or purpose." /> : null}
              {(data?.items ?? []).map((p) => (
                <tr key={p.id}>
                  <Td>{formatDateTime(p.paid_at ?? p.created_at)}</Td>
                  <Td>
                    <div className="font-semibold text-ink">{p.payer_name ?? "—"}</div>
                    <div className="text-muted">{p.payer_email}</div>
                  </Td>
                  <Td>
                    {PURPOSE_LABEL[p.purpose]}
                    {p.dues_months ? ` · ${p.dues_months} mo` : ""}
                  </Td>
                  <Td className="font-semibold text-ink">{naira(p.amount_naira)}</Td>
                  <Td>
                    <StatusBadge status={p.status === "abandoned" ? "Not finished" : p.status} />
                  </Td>
                  <Td>{p.channel ?? "—"}</Td>
                  <Td className="font-mono text-[11px]">{p.reference}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        {data && data.total > PAGE ? (
          <div className="mt-4 flex items-center justify-end gap-2 text-sm">
            <SecondaryButton onClick={() => setPage((n) => Math.max(0, n - 1))} disabled={page === 0}>
              Previous
            </SecondaryButton>
            <span className="text-muted">
              Page {page + 1} of {Math.ceil(data.total / PAGE)}
            </span>
            <SecondaryButton onClick={() => setPage((n) => n + 1)} disabled={(page + 1) * PAGE >= data.total}>
              Next
            </SecondaryButton>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
