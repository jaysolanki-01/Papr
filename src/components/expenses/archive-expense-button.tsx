"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleExpenseArchive } from "@/app/actions/expenses";

interface ArchiveExpenseButtonProps {
  expenseId: string;
  isArchived: boolean;
}

export function ArchiveExpenseButton({
  expenseId,
  isArchived,
}: ArchiveExpenseButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleToggle() {
    startTransition(async () => {
      await toggleExpenseArchive(expenseId);
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleToggle}
      disabled={pending}
    >
      {isArchived ? (
        <>
          <ArchiveRestore className="mr-1 h-4 w-4" />
          Restore
        </>
      ) : (
        <>
          <Archive className="mr-1 h-4 w-4" />
          Archive
        </>
      )}
    </Button>
  );
}
