"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type WorkOrder = { id: number; order_number: number; workshop_id: number; client_id: number; vehicle_id: number; entry_date: string; estimated_delivery_date?: string | null; status: "pendiente" | "en_proceso" | "finalizado" | "entregado"; issue_description: string; diagnosis?: string | null; work_performed?: string | null; notes?: string | null; labor_cost: number | string; parts_cost: number | string; total: number | string; created_at?: string; updated_at?: string };
type Client = { id: number; full_name: string; phone: string };
type Vehicle = { id: number; client_id: number; plate: string; brand: string; model: string };
type WorkOrderItem = { id: number; work_order_id: number; subtotal: number | string };
type Stats = { activeCount: number; completedCount: number; deliveredCount: number; pendingCount: number; monthlyRevenue: number };

function statusLabel(status: WorkOrder["status"]) {
  return { pendiente: "Pendiente", en_proceso: "En proceso", finalizado: "Finalizado", entregado: "Entregado" }[status] || status;
}
function statusClasses(status: WorkOrder["status"]) {
  return {
    pendiente: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
    en_proceso: "bg-blue-500/15 text-blue-300 border border-blue-500/30",
    finalizado: "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
    entregado: "bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30",
  }[status] || "bg-slate-500/15 text-slate-300 border border-slate-500/30";
}
function formatMoney(value: number | string) {
  return new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(Number(value || 0));
}
function buildStats(
  workOrders: WorkOrder[],
  orderTotals: Record<number, number>
): Stats {
  const now = new Date();

  return workOrders.reduce<Stats>((acc, item) => {
    const orderDate = item.entry_date
      ? new Date(`${item.entry_date}T00:00:00`)
      : null;

    const isCurrentMonth =
      orderDate &&
      orderDate.getMonth() === now.getMonth() &&
      orderDate.getFullYear() === now.getFullYear();

    if (item.status === "pendiente") acc.pendingCount += 1;
    if (item.status === "en_proceso") acc.activeCount += 1;
    if (item.status === "finalizado") acc.completedCount += 1;
    if (item.status === "entregado") acc.deliveredCount += 1;

    if (isCurrentMonth) {
      acc.monthlyRevenue += orderTotals[item.id] ?? Number(item.total || 0);
    }

    return acc;
  }, {
    activeCount: 0,
    completedCount: 0,
    deliveredCount: 0,
    pendingCount: 0,
    monthlyRevenue: 0,
  });
}
function normalizeSearch(value: string | number | null | undefined) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export default function WorkOrdersPage() {
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [orderTotals, setOrderTotals] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<WorkOrder["status"] | "all">("all");

  useEffect(() => {
    const load = async () => {
      try {
        const [wo, c, v] = await Promise.all([
          apiFetch<WorkOrder[]>("/work-orders/"),
          apiFetch<Client[]>("/clients/"),
          apiFetch<Vehicle[]>("/vehicles/"),
        ]);

        const totalsEntries = await Promise.all(
          wo.map(async (order) => {
            try {
              const items = await apiFetch<WorkOrderItem[]>(
                `/work-order-items/work-order/${order.id}`
              );

              const total = items.reduce(
                (sum, item) => sum + Number(item.subtotal || 0),
                0
              );

              return [order.id, total] as const;
            } catch {
              return [order.id, Number(order.total || 0)] as const;
            }
          })
        );

        setWorkOrders(wo);
        setClients(c);
        setVehicles(v);
        setOrderTotals(Object.fromEntries(totalsEntries));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las órdenes"
        );
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const clientMap = new Map(clients.map((client) => [client.id, client]));
  const vehicleMap = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const stats = buildStats(workOrders, orderTotals);
  const query = normalizeSearch(search);
  const compact = (value: string) => value.replace(/[-\s]/g, "");
  const filteredOrders = workOrders.filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    if (!query) return true;
    const client = clientMap.get(order.client_id);
    const vehicle = vehicleMap.get(order.vehicle_id);
    const fields = [client?.full_name, client?.phone, vehicle?.plate, vehicle?.brand, vehicle?.model, `${vehicle?.brand ?? ""} ${vehicle?.model ?? ""}`];
    const numberQuery = query.replace(/^(?:ot\s*#?\s*|#\s*)/, "");
    return (numberQuery !== "" && /^\d+$/.test(numberQuery) && String(order.order_number).includes(numberQuery)) ||
      fields.some((field) => normalizeSearch(field).includes(query)) ||
      (compact(query) !== "" && [vehicle?.plate, client?.phone].some((field) => compact(normalizeSearch(field)).includes(compact(query))));
  });

  if (loading) return <main className="min-h-screen bg-slate-950 text-white p-6"><div className="max-w-7xl mx-auto">Cargando órdenes...</div></main>;
  if (error) return <main className="min-h-screen bg-slate-950 text-white p-6"><div className="max-w-7xl mx-auto rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-200">{error}</div></main>;

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div><h1 className="text-3xl font-bold">Órdenes de trabajo</h1><p className="text-slate-400 mt-1">Control operativo del taller con estados de todas las órdenes e ingresos del mes.</p></div>
          <Link href="/dashboard/work-orders/new" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 transition">+ Nueva orden</Link>
        </div>
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5 mb-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">Pendientes</p><p className="mt-2 text-3xl font-bold">{stats.pendingCount}</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">En proceso</p><p className="mt-2 text-3xl font-bold">{stats.activeCount}</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">Finalizadas</p><p className="mt-2 text-3xl font-bold">{stats.completedCount}</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">Entregadas</p><p className="mt-2 text-3xl font-bold">{stats.deliveredCount}</p></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4"><p className="text-sm text-slate-400">Ingresos del mes</p><p className="mt-2 text-3xl font-bold">{formatMoney(stats.monthlyRevenue)}</p></div>
        </section>
        <section className="mb-5 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1 min-w-0">
              <label htmlFor="order-search" className="mb-2 block text-sm font-medium">Buscar órdenes de trabajo</label>
              <input id="order-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Número de OT, cliente, teléfono, placa, marca o modelo..." className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label htmlFor="order-status" className="mb-2 block text-sm font-medium">Estado</label>
              <select id="order-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as WorkOrder["status"] | "all")} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="all">Todos los estados</option>
                <option value="pendiente">Pendiente</option>
                <option value="en_proceso">En proceso</option>
                <option value="finalizado">Finalizado</option>
                <option value="entregado">Entregado</option>
              </select>
            </div>
            <button type="button" onClick={() => { setSearch(""); setStatusFilter("all"); }} className="rounded-xl border border-slate-700 px-4 py-3 hover:bg-slate-800 transition">Limpiar</button>
          </div>
          <p className="mt-3 text-sm text-slate-400" aria-live="polite">Mostrando {filteredOrders.length} de {workOrders.length} órdenes registradas.</p>
        </section>
        <section>
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-800/70 text-slate-200"><tr><th className="text-left px-4 py-3">OT</th><th className="text-left px-4 py-3">Cliente</th><th className="text-left px-4 py-3">Vehículo</th><th className="text-left px-4 py-3">Ingreso</th><th className="text-left px-4 py-3">Entrega</th><th className="text-left px-4 py-3">Estado</th><th className="text-left px-4 py-3">Problema</th><th className="text-left px-4 py-3">Total</th><th className="text-left px-4 py-3">Acciones</th></tr></thead>
              <tbody>{filteredOrders.length === 0 ? <tr><td colSpan={9} className="px-4 py-6 text-center text-slate-400">{workOrders.length === 0 ? "No hay órdenes registradas." : "No se encontraron órdenes con los filtros seleccionados."}</td></tr> : filteredOrders.map((order) => {
                const client = clientMap.get(order.client_id);
                const vehicle = vehicleMap.get(order.vehicle_id);
                return <tr key={order.id} className="border-t border-slate-800 align-top"><td className="px-4 py-3 font-semibold">#{order.order_number}</td><td className="px-4 py-3"><div className="font-medium">{client?.full_name || `Cliente #${order.client_id}`}</div><div className="text-slate-400 text-xs">{client?.phone || "-"}</div></td><td className="px-4 py-3">{vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.plate})` : `Vehículo #${order.vehicle_id}`}</td><td className="px-4 py-3">{order.entry_date}</td><td className="px-4 py-3">{order.estimated_delivery_date || "-"}</td><td className="px-4 py-3"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusClasses(order.status)}`}>{statusLabel(order.status)}</span></td><td className="px-4 py-3 max-w-[280px]"><div className="line-clamp-2">{order.issue_description}</div></td><td className="px-4 py-3 font-semibold">{formatMoney(orderTotals[order.id] ?? order.total)}</td><td className="px-4 py-3"><Link href={`/dashboard/work-orders/${order.id}/edit`} className="rounded-lg bg-blue-600 px-3 py-2 text-center hover:bg-blue-500 transition">Editar orden</Link></td></tr>;
              })}</tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}


