-- Verteilung des Finaltopfs je Zyklus (Platz 1 bis 10 in Prozent), bisher fest im Code.
alter table public.cycle_cash
  add column final_payout int[] not null default '{25,20,15,10,5,5,5,5,5,5}',
  add constraint cycle_cash_final_payout check (
    array_ndims(final_payout) = 1
    and array_lower(final_payout, 1) = 1
    and cardinality(final_payout) = 10
    and array_position(final_payout, null) is null
    and 0 <= all (final_payout)
    and final_payout[1] + final_payout[2] + final_payout[3] + final_payout[4] + final_payout[5]
      + final_payout[6] + final_payout[7] + final_payout[8] + final_payout[9] + final_payout[10] = 100
  );
