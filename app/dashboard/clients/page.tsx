"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Client = {
  id: number;
  workshop_id: number;
  full_name: string;
  identification: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  created_at?: string;
};

function normalizeSearch(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const terms = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const filteredClients = clients.filter((client) => {
    const searchable = normalizeSearch(
      [client.full_name, client.identification, client.phone, client.email]
        .filter(Boolean)
        .join(" ")
    );
    return terms.every((term) => searchable.includes(term));
  });

  useEffect(() => {
    apiFetch<Client[]>("/clients/")
      .then(setClients)
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los clientes"
        )
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white p-6">
        <div className="max-w-7xl mx-auto">Cargando clientes...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-950 text-white p-6">
        <div className="max-w-7xl mx-auto rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-200">
          {error}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Clientes</h1>
            <p className="text-slate-400 mt-1">
              Listado de clientes del taller autenticado.
            </p>
          </div>

          <Link
            href="/dashboard/clients/new"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 transition"
          >
            + Nuevo cliente
          </Link>
        </div>

        <div className="mb-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <label htmlFor="client-search" className="mb-2 block text-sm font-medium text-slate-200">
            Buscar clientes
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="client-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, cédula, RUC, teléfono o correo..."
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 transition"
              >
                Limpiar
              </button>
            )}
          </div>
          <p aria-live="polite" className="mt-3 text-sm text-slate-400">
            Mostrando {filteredClients.length} de {clients.length} clientes registrados.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-800/70 text-slate-200">
              <tr>
                <th className="text-left px-4 py-3">Nombre</th>
                <th className="text-left px-4 py-3">Identificación</th>
                <th className="text-left px-4 py-3">Teléfono</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Dirección</th>
                <th className="text-right px-4 py-3">Acciones</th>
              </tr>
            </thead>

            <tbody>
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    {clients.length === 0
                      ? "No hay clientes registrados."
                      : "No se encontraron clientes que coincidan con la búsqueda."}
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr key={client.id} className="border-t border-slate-800">
                    <td className="px-4 py-3 font-medium text-white">
                      {client.full_name}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {client.identification}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{client.phone}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {client.email || "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {client.address || "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/dashboard/clients/${client.id}/edit`}
                        className="inline-flex rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition"
                      >
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

