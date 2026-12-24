"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Card, CardBody, CardHeader, Field, Input, Select } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { addEntry, createGameDay, setRegistrationFor, updateClosedDate, updateGameDay, type FormState } from "./actions";

const initial: FormState = {};

function Messages({ state }: { state: FormState }) {
  return (
    <>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </>
  );
}

export function CreateGameDayForm({ t, needsCycle }: { t: Dictionary; needsCycle: boolean }) {
  const [state, action] = useActionState(createGameDay, initial);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Messages state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <Field label={t.gameDays.date} htmlFor="played_on">
          <Input id="played_on" name="played_on" type="date" required />
        </Field>
        <Field label={t.gameDays.time} htmlFor="starts_at">
          <Input id="starts_at" name="starts_at" type="time" defaultValue="20:00" />
        </Field>
      </div>
      <Field
        label={needsCycle ? t.gameDays.newCycle : `${t.gameDays.newCycle} (${t.common.optional})`}
        htmlFor="new_cycle"
        hint={t.gameDays.newCycleHint}
      >
        <Input id="new_cycle" name="new_cycle" maxLength={40} required={needsCycle} />
      </Field>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.gameDays.create}</SubmitButton>
      </div>
    </form>
  );
}

/** Termin eines offenen Spieltags; ein schon eingetragenes Datum ändern nur Super-Admins (`dateLocked`). */
export function EditGameDayForm({
  t,
  id,
  playedOn,
  startsAt,
  dateLocked,
}: {
  t: Dictionary;
  id: string;
  playedOn: string;
  startsAt: string;
  dateLocked: boolean;
}) {
  const [state, action] = useActionState(updateGameDay, initial);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Messages state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t.gameDays.date} htmlFor="edit_played_on" className="min-w-40 flex-1">
          <Input id="edit_played_on" name="played_on" type="date" required readOnly={dateLocked} className="read-only:opacity-60" defaultValue={playedOn} />
        </Field>
        <Field label={t.gameDays.time} htmlFor="edit_starts_at" className="w-32">
          <Input id="edit_starts_at" name="starts_at" type="time" required defaultValue={startsAt} />
        </Field>
        <SubmitButton variant="secondary" pendingText={t.common.saving}>
          {t.common.save}
        </SubmitButton>
      </div>
      {dateLocked ? <p className="text-xs text-muted-foreground">{t.gameDays.dateLockedHint}</p> : null}
    </form>
  );
}

/** Datum eines abgeschlossenen Spieltags (nur für Super-Admins einblenden). */
export function ClosedDateCard({ t, id, playedOn }: { t: Dictionary; id: string; playedOn: string | null }) {
  const [state, action] = useActionState(updateClosedDate, initial);
  return (
    <Card className="rail print:hidden">
      <CardHeader title={t.gameDays.editDate} description={t.gameDays.editDateHint} />
      <CardBody>
        <form action={action} className="flex flex-col gap-3" noValidate>
          <Messages state={state} />
          <input type="hidden" name="id" value={id} />
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.gameDays.date} htmlFor="closed_played_on" className="w-48">
              <Input key={playedOn} id="closed_played_on" name="played_on" type="date" required defaultValue={playedOn ?? ""} />
            </Field>
            <SubmitButton variant="secondary" pendingText={t.common.saving}>
              {t.common.save}
            </SubmitButton>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

export function AddEntryForm({ t, id, players }: { t: Dictionary; id: string; players: { id: string; nickname: string }[] }) {
  const [state, action] = useActionState(addEntry, initial);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate key={state.success}>
      <Messages state={state} />
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t.gameDays.live.choose} htmlFor="player_id" className="min-w-48 flex-1">
          <Select id="player_id" name="player_id" defaultValue="">
            <option value="">–</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.gameDays.live.orNew} htmlFor="nickname" className="min-w-40 flex-1">
          <Input id="nickname" name="nickname" maxLength={60} />
        </Field>
        <SubmitButton size="md" pendingText={t.common.saving}>
          {t.gameDays.live.addButton}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Zusage oder Absage für einen Spieler eintragen, der noch nicht geantwortet hat (z. B. nach einem Anruf). */
export function RegisterPlayerForm({ t, id, players }: { t: Dictionary; id: string; players: { id: string; nickname: string }[] }) {
  return (
    <Card className="rail">
      <CardHeader title={t.gameDays.registerFor} description={t.gameDays.registerForHint} />
      <CardBody>
        {/* key: nach dem Eintragen ist der Spieler aus der Liste, die Auswahl beginnt von vorn */}
        <form action={setRegistrationFor} key={players.length} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="id" value={id} />
          <Field label={t.gameDays.live.choose} htmlFor="register_player" className="min-w-48 flex-1">
            <Select id="register_player" name="player_id" required defaultValue="">
              <option value="">–</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))}
            </Select>
          </Field>
          <SubmitButton name="status" value="in" pendingText={t.common.saving}>
            {t.gameDays.setIn}
          </SubmitButton>
          <SubmitButton name="status" value="out" variant="secondary" pendingText={t.common.saving}>
            {t.gameDays.setOut}
          </SubmitButton>
        </form>
      </CardBody>
    </Card>
  );
}
