import { useState } from "react";
import { Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ToolGroup = {
  key: string;
  label: string;
  items: { icon: LucideIcon; label: string; path: string }[];
};

export function WorkspaceToolFinder({
  groups,
  iconOnly,
  onSelect,
}: {
  groups: ToolGroup[];
  iconOnly: boolean;
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={iconOnly ? "ghost" : "outline"}
          aria-label="Find a workspace tool"
          className={cn(
            "h-11 text-muted-foreground",
            iconOnly ? "w-11 px-0" : "w-full justify-start"
          )}
        >
          <Search size={17} aria-hidden="true" />
          {!iconOnly && "Find a tool"}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-3 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Find a workspace tool</DialogTitle>
          <DialogDescription className="sr-only">
            Search the tools in your workspace navigation.
          </DialogDescription>
        </DialogHeader>
        <Command className="border border-border">
          <CommandInput
            placeholder="Search tools…"
            aria-label="Search workspace tools"
          />
          <CommandList className="max-h-[min(45vh,300px)] overscroll-contain">
            <CommandEmpty>No matching tools.</CommandEmpty>
            {groups.map(group => (
              <CommandGroup key={group.key} heading={group.label}>
                {group.items.map(item => (
                  <CommandItem
                    key={item.path}
                    value={item.label}
                    keywords={[
                      group.label,
                      ...item.path.split(/[/-]/).filter(Boolean),
                    ]}
                    className="min-h-11 px-3"
                    onSelect={() => {
                      setOpen(false);
                      onSelect(item.path);
                    }}
                  >
                    <item.icon aria-hidden="true" />
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
