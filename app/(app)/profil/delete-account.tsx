import type { Dictionary } from "@/lib/i18n/types";
import { AccountRequestForm } from "./account-request";

/** Kontolöschung beantragen; gelöscht wird erst nach Freigabe durch einen Admin. */
export function DeleteAccountForm({ t }: { t: Dictionary }) {
  return <AccountRequestForm t={t} kind="delete" />;
}
