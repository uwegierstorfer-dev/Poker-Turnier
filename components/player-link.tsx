import Link from "next/link";
import { cn } from "@/lib/utils";

/** Spielername als Link zum Spielerprofil. */
export function PlayerLink({ id, name, className }: { id: string; name: string; className?: string }) {
  return (
    <Link href={`/spieler/${id}`} className={cn("hover:text-primary hover:underline", className)}>
      {name}
    </Link>
  );
}
