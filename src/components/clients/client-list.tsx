"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Building2,
  User,
  Mail,
  Phone,
  Archive,
  ArchiveRestore,
  MoreHorizontal,
  Download,
  Trash2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toggleClientArchive, deleteClient } from "@/app/actions/clients";
import { buildCsv, downloadCsv } from "@/lib/utils/csv";
import type { Client } from "@/types";

interface ClientListProps {
  clients: Client[];
  canCreate: boolean;
  canArchive: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export function ClientList({
  clients,
  canCreate,
  canArchive,
  canEdit,
  canDelete,
}: ClientListProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [pending, startTransition] = useTransition();
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  const filtered = clients.filter((c) => {
    if (!showArchived && c.is_archived) return false;
    if (showArchived && !c.is_archived) return false;

    if (typeFilter !== "all" && c.client_type !== typeFilter) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        c.client_name.toLowerCase().includes(term) ||
        (c.company_name?.toLowerCase().includes(term) ?? false) ||
        (c.email?.toLowerCase().includes(term) ?? false) ||
        (c.phone?.includes(term) ?? false)
      );
    }

    return true;
  });

  function handleExportCsv() {
    const headers = ["Name", "Company", "Type", "Email", "Phone", "GSTIN", "City", "State", "Country", "Pincode"];
    const rows = filtered.map((c) => [
      c.client_name,
      c.company_name,
      c.client_type,
      c.email,
      c.phone,
      c.gstin,
      c.city,
      c.state,
      c.country,
      c.pincode,
    ]);
    const label = showArchived ? "archived" : "active";
    downloadCsv(buildCsv(headers, rows), `clients-${label}-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function handleArchiveToggle(id: string, archive: boolean) {
    startTransition(async () => {
      await toggleClientArchive(id, archive);
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    startTransition(async () => {
      await deleteClient(deleteTarget.id);
      setDeleteTarget(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All types</option>
            <option value="business">Business</option>
            <option value="individual">Individual</option>
          </select>
          <Button
            variant={showArchived ? "default" : "outline"}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
          >
            <Archive className="mr-1 h-4 w-4" />
            {showArchived ? "Archived" : "Active"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="mr-1 h-4 w-4" />
            Export CSV
          </Button>
          {canCreate && (
            <Button size="sm" render={<Link href="/clients/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              New Client
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            {search || typeFilter !== "all" ? (
              <p>No clients match your filters.</p>
            ) : showArchived ? (
              <p>No archived clients.</p>
            ) : (
              <>
                <p>No clients yet.</p>
                {canCreate && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/clients/new" />}
                  >
                    Add your first client
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((client) => (
            <Card
              key={client.id}
              className="group relative transition-colors hover:border-foreground/20"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <Link
                    href={`/clients/${client.id}`}
                    className="min-w-0 flex-1"
                  >
                    <h3 className="truncate text-sm font-medium group-hover:text-primary">
                      {client.client_name}
                    </h3>
                    {client.company_name && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <Building2 className="h-3 w-3 shrink-0" />
                        {client.company_name}
                      </p>
                    )}
                  </Link>
                  <div className="ml-2 flex items-center gap-1.5">
                    {client.client_type && (
                      <Badge variant="secondary" className="text-xs">
                        {client.client_type === "business" ? (
                          <Building2 className="mr-1 h-3 w-3" />
                        ) : (
                          <User className="mr-1 h-3 w-3" />
                        )}
                        {client.client_type}
                      </Badge>
                    )}
                    {(canEdit || canArchive) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEdit && (
                            <DropdownMenuItem
                              render={
                                <Link href={`/clients/${client.id}/edit`} />
                              }
                            >
                              Edit
                            </DropdownMenuItem>
                          )}
                          {canArchive && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleArchiveToggle(
                                  client.id,
                                  !client.is_archived
                                )
                              }
                              disabled={pending}
                            >
                              {client.is_archived ? (
                                <>
                                  <ArchiveRestore className="mr-2 h-4 w-4" />
                                  Restore
                                </>
                              ) : (
                                <>
                                  <Archive className="mr-2 h-4 w-4" />
                                  Archive
                                </>
                              )}
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(client)}
                              disabled={pending}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-1">
                  {client.email && (
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      <Mail className="h-3 w-3 shrink-0" />
                      {client.email}
                    </p>
                  )}
                  {client.phone && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="h-3 w-3 shrink-0" />
                      {client.phone}
                    </p>
                  )}
                </div>

                {client.city && (
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    {[client.city, client.state].filter(Boolean).join(", ")}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} client{filtered.length !== 1 ? "s" : ""}
        {showArchived ? " (archived)" : ""}
      </p>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete client?</DialogTitle>
            <DialogDescription>
              <strong>{deleteTarget?.client_name}</strong> will be moved to trash. You can restore them from the trash section.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm} disabled={pending}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
