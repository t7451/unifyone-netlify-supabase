import { useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { recordFrom } from "./MasterControl.utils";

type Workspace = { id: number; name: string; featureFlags?: unknown };
type Module = { key: string; label: string };
type FlagMode = "soft" | "hard";
type Change = {
  scope: "tenant" | "global";
  tenantId?: number;
  flags: Array<{
    key: string;
    enabled: boolean;
    rolloutPercent: number;
    flagType: FlagMode;
  }>;
};

const SOURCES = {
  template: "Provisioning template",
  global: "All workspaces",
  tenant: "Workspace override",
};

function readFlag(value: unknown) {
  const record = recordFrom(value);
  const enabled = typeof value === "boolean" ? value : record.enabled;
  const rollout = record.rolloutPercent;
  const mode: FlagMode | undefined =
    record.flagType === "soft" || record.flagType === "hard"
      ? record.flagType
      : undefined;
  const source = record.source;
  return {
    enabled: typeof enabled === "boolean" ? enabled : undefined,
    rollout:
      typeof rollout === "number" &&
      Number.isInteger(rollout) &&
      rollout >= 0 &&
      rollout <= 100
        ? rollout
        : undefined,
    mode,
    source:
      source === "template" || source === "tenant" || source === "global"
        ? SOURCES[source]
        : undefined,
  };
}

function FlagEditor({
  item,
  saved,
  workspace,
  count,
  pending,
  save,
}: {
  item: Module;
  saved: ReturnType<typeof readFlag>;
  workspace: Workspace;
  count: number;
  pending: boolean;
  save: (input: Change) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(saved.enabled ?? true);
  const [rollout, setRollout] = useState(String(saved.rollout ?? 100));
  const [mode, setMode] = useState<FlagMode>(saved.mode ?? "soft");
  const [scope, setScope] = useState<Change["scope"]>("tenant");
  const [error, setError] = useState("");
  const destination =
    scope === "global" ? `all ${count} workspaces` : workspace.name;

  function changeOpen(next: boolean) {
    if (pending) return;
    if (next) {
      setEnabled(saved.enabled ?? true);
      setRollout(String(saved.rollout ?? 100));
      setMode(saved.mode ?? "soft");
      setScope("tenant");
      setError("");
    }
    setOpen(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    try {
      await save({
        scope,
        ...(scope === "tenant" ? { tenantId: workspace.id } : {}),
        flags: [
          {
            key: item.key,
            enabled,
            rolloutPercent: Number(rollout),
            flagType: mode,
          },
        ],
      });
      setOpen(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save this flag."
      );
    }
  }

  const edit = saved.enabled === undefined ? "Configure" : "Edit";
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11"
          aria-label={`${edit} ${item.label}`}
          disabled={pending}
        >
          {edit}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item.label}</DialogTitle>
          <DialogDescription>
            Choose the values and where to save them.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-2 text-sm">
            Scope
            <select
              aria-label="Scope"
              className="min-h-11 rounded-md border bg-background px-3"
              value={scope}
              onChange={event =>
                setScope(event.target.value === "global" ? "global" : "tenant")
              }
            >
              <option value="tenant">{workspace.name}</option>
              <option value="global">All {count} workspaces</option>
            </select>
          </label>
          {scope === "global" && (
            <p className="text-sm text-amber-400">
              This replaces any saved value for this flag across all existing
              workspaces.
            </p>
          )}
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={event => setEnabled(event.target.checked)}
            />
            Enabled
          </label>
          <label className="grid gap-2 text-sm">
            Rollout percentage
            <Input
              type="number"
              min="0"
              max="100"
              step="1"
              required
              value={rollout}
              onChange={event => setRollout(event.target.value)}
            />
          </label>
          <label className="grid gap-2 text-sm">
            Mode
            <select
              aria-label="Mode"
              className="min-h-11 rounded-md border bg-background px-3"
              value={mode}
              onChange={event =>
                setMode(event.target.value === "hard" ? "hard" : "soft")
              }
            >
              <option value="soft">Soft</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending} className="min-h-11">
            {pending ? "Saving and checking…" : `Save to ${destination}`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FeatureFlagMatrix({
  modules,
  workspaces,
  selectedId,
  onSelect,
  pending,
  save,
}: {
  modules: readonly Module[];
  workspaces: Workspace[];
  selectedId: string;
  onSelect: (id: string) => void;
  pending: boolean;
  save: (input: Change) => Promise<unknown>;
}) {
  const workspace = workspaces.find(item => String(item.id) === selectedId);
  const flags = recordFrom(workspace?.featureFlags);
  const catalog = new Map(modules.map(item => [item.key, item]));
  for (const key of Object.keys(flags)) {
    if (!catalog.has(key)) catalog.set(key, { key, label: key });
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardTitle className="flex items-center gap-2">
          <Flag className="h-4 w-4" /> Feature flags
        </CardTitle>
        {workspaces.length > 0 && (
          <label className="grid gap-2 text-sm sm:max-w-xs">
            Workspace
            <select
              aria-label="Workspace"
              className="min-h-11 rounded-md border bg-background px-3"
              value={selectedId}
              onChange={event => onSelect(event.target.value)}
              disabled={pending}
            >
              <option value="" disabled>
                Select a workspace
              </option>
              {workspaces.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </CardHeader>
      <CardContent>
        {!workspace ? (
          <p className="text-sm text-muted-foreground">
            Select a workspace to see its saved flags.
          </p>
        ) : (
          <ul
            className="divide-y divide-border"
            aria-label="Saved feature flags"
          >
            {Array.from(catalog.values()).map(item => {
              const saved = readFlag(flags[item.key]);
              const detail = [
                saved.source,
                saved.rollout !== undefined
                  ? `${saved.rollout}% rollout`
                  : null,
                saved.mode
                  ? `${saved.mode === "hard" ? "Hard" : "Soft"} mode`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-medium">
                      {item.label}
                    </h3>
                    <Badge
                      variant={saved.enabled === true ? "default" : "outline"}
                      className="mt-1"
                    >
                      {saved.enabled === undefined
                        ? "Unconfigured"
                        : saved.enabled
                          ? "Enabled"
                          : "Disabled"}
                    </Badge>
                    {detail && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {detail}
                      </p>
                    )}
                  </div>
                  <FlagEditor
                    key={workspace.id}
                    item={item}
                    saved={saved}
                    workspace={workspace}
                    count={workspaces.length}
                    pending={pending}
                    save={save}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
