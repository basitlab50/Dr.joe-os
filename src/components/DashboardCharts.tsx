"use client";

import React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatCurrency } from "@/lib/format";

export default function DashboardCharts({
  monthlySeries,
  occupancyBreakdown,
  totalUnits,
}: {
  monthlySeries: Array<{ month: string; income: number; expenses: number; noi: number }>;
  occupancyBreakdown: Array<{ name: string; value: number; color: string }>;
  totalUnits: number;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Income vs. Operating Expenses (6 Months)
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Verified financial ledger entries across managed properties
            </p>
          </div>
          <Link href="/dashboard/finance" className="text-xs font-medium text-[#064E3B] hover:underline">
            Full Ledger →
          </Link>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E2D8" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val: number) => formatCurrency(val)} />
              <Bar dataKey="income" name="Income" fill="#064E3B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#D97706" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">Unit Occupancy Mix</h3>
        <p className="mb-4 text-xs text-[var(--ink-muted)]">Live unit inventory breakdown</p>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={
                  totalUnits > 0
                    ? occupancyBreakdown
                    : [{ name: "No Units", value: 1, color: "#E7E2D8" }]
                }
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={3}
              >
                {(totalUnits > 0
                  ? occupancyBreakdown
                  : [{ name: "No Units", value: 1, color: "#E7E2D8" }]
                ).map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex justify-center gap-4 text-xs">
          {occupancyBreakdown.map((item) => (
            <div key={item.name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-[var(--ink-secondary)]">
                {item.name} ({item.value})
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
