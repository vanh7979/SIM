import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { servicesApi } from "@/api/services";
import { toast } from "@/store/toastStore";
import ServiceTable from "./ServiceTable";
import ServiceLogDrawer from "./ServiceLogDrawer";
import ConfirmModal from "@/components/ui/ConfirmModal";
import type { Service } from "@/types";
import "@/styles/containers.css";

type Filter = "all" | "active" | "inactive";
type ServiceAction = "start" | "stop" | "restart";

interface Props {
  serverId: string;
}

export default function ServicesTab({ serverId }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [logTarget, setLogTarget] = useState<Service | null>(null);
  const [pendingMap, setPendingMap] = useState<Record<string, ServiceAction | null>>({});
  const [confirmPending, setConfirmPending] = useState<{ name: string; action: ServiceAction } | null>(null);

  const qc = useQueryClient();

  const {
    data: services = [],
    isFetching,
    refetch,
  } = useQuery<Service[]>({
    queryKey: ["services", serverId],
    queryFn: () => servicesApi.getByServer(serverId),
    refetchInterval: 10_000,
    enabled: !!serverId,
  });

  const actionMut = useMutation({
    mutationFn: ({ name, action }: { name: string; action: ServiceAction }) =>
      servicesApi[action](serverId, name),
    onMutate: ({ name, action }) =>
      setPendingMap((m) => ({ ...m, [name]: action })),
    onSuccess: (_d, { name, action }) => {
      toast.success(`Service ${name} ${action} successful`);
    },
    onError: (_e, { name, action }) => {
      toast.error(`Service ${name} ${action} failed`);
    },
    onSettled: (_d, _e, { name }) => {
      setPendingMap((m) => ({ ...m, [name]: null }));
      qc.invalidateQueries({ queryKey: ["services", serverId] });
    },
  });

  const total = services.length;
  const running = services.filter((s) => s.active === "active").length;
  const failed = services.filter((s) => s.active === "failed").length;

  const stats = [
    { label: "Total", value: total, color: "color-mix(in srgb, var(--foreground) 75%, transparent)" },
    { label: "Active", value: running, color: "#34d399" },
    { label: "Failed", value: failed, color: "#f87171" },
  ];

  return (
    <div
      className="flex flex-col h-full p-6 overflow-hidden bg-background"
      style={{ position: "relative" }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundImage:
            "radial-gradient(circle, currentColor 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          opacity: 0.05,
          color: "var(--foreground)",
        }}
      />

      {/* Stats */}
      <div className="relative grid grid-cols-3 gap-3 mb-5 flex-shrink-0">
        {stats.map((s) => (
          <div key={s.label} className="stat-card">
            <p className="text-xs font-mono uppercase tracking-[0.18em] mb-1.5 text-foreground/30">
              {s.label}
            </p>
            <p
              className="text-xl font-mono font-semibold"
              style={{ color: s.color }}
            >
              {s.value}
            </p>
            <p className="text-xs font-mono mt-1 text-foreground/25">
              services
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="relative flex flex-col flex-1 min-h-0">
        <ServiceTable
          services={services}
          isFetching={isFetching}
          filter={filter}
          pendingMap={pendingMap}
          onFilter={setFilter}
          onRefresh={refetch}
          onAction={(name, action) => setConfirmPending({ name, action })}
          onViewLogs={(s) => setLogTarget(s)}
        />
      </div>

      {logTarget && (
        <ServiceLogDrawer
          serverId={serverId}
          service={logTarget}
          onClose={() => setLogTarget(null)}
        />
      )}

      {confirmPending && (
        <ConfirmModal
          title={`${confirmPending.action.charAt(0).toUpperCase() + confirmPending.action.slice(1)} Service`}
          message={
            <>
              {confirmPending.action.charAt(0).toUpperCase() + confirmPending.action.slice(1)} service{' '}
              <strong className="text-foreground/85">{confirmPending.name}</strong>?
            </>
          }
          confirmLabel={confirmPending.action.charAt(0).toUpperCase() + confirmPending.action.slice(1)}
          danger={confirmPending.action === 'stop'}
          isLoading={actionMut.isPending}
          onConfirm={() => {
            actionMut.mutate(
              { name: confirmPending.name, action: confirmPending.action },
              { onSettled: () => setConfirmPending(null) },
            );
          }}
          onClose={() => setConfirmPending(null)}
        />
      )}
    </div>
  );
}
