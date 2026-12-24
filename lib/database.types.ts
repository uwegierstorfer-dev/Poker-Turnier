// Aus Supabase generiert (generate_typescript_types) und auf die benötigten Hilfstypen gekürzt.
// Nach Schemaänderungen neu erzeugen.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Role = "user" | "timer" | "director" | "admin" | "superadmin";
type Status = "pending" | "active" | "blocked";
type CycleStatus = "planned" | "running" | "closed";
type GameDayKind = "regular" | "final" | "small_final" | "ladies";
type ResultSource = "list" | "ranking" | "live";
type GameDayStatus = "planned" | "live" | "closed";
type RegistrationStatus = "invited" | "in" | "out";
type TimerKind = "main" | "ll";
type TimerStatus = "idle" | "running" | "paused" | "break";
type BlindTemplateKind = "main" | "ll" | "final";
type AccountRequestKind = "export" | "delete";
type AccountRequestStatus = "open" | "approved" | "rejected" | "withdrawn";

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      account_requests: {
        Row: { created_at: string; decided_at: string | null; decided_by: string | null; decision_reason: string | null; id: string; kind: AccountRequestKind; reason: string | null; status: AccountRequestStatus; user_id: string };
        Insert: { created_at?: string; decided_at?: string | null; decided_by?: string | null; decision_reason?: string | null; id?: string; kind: AccountRequestKind; reason?: string | null; status?: AccountRequestStatus; user_id: string };
        Update: { created_at?: string; decided_at?: string | null; decided_by?: string | null; decision_reason?: string | null; id?: string; kind?: AccountRequestKind; reason?: string | null; status?: AccountRequestStatus; user_id?: string };
        Relationships: [];
      };
      blind_templates: {
        Row: { kind: BlindTemplateKind; levels: Json; updated_at: string; updated_by: string | null };
        Insert: { kind: BlindTemplateKind; levels: Json; updated_at?: string; updated_by?: string | null };
        Update: { kind?: BlindTemplateKind; levels?: Json; updated_at?: string; updated_by?: string | null };
        Relationships: [];
      };
      app_settings: {
        Row: { club_name: string; default_locale: string; id: number; operator_city: string | null; operator_email: string | null; operator_name: string | null; operator_phone: string | null; operator_street: string | null; stats_hidden: string[]; rankings_hidden: string[]; updated_at: string; updated_by: string | null; venue: string | null };
        Insert: { club_name?: string; default_locale?: string; id?: number; operator_city?: string | null; operator_email?: string | null; operator_name?: string | null; operator_phone?: string | null; operator_street?: string | null; stats_hidden?: string[]; rankings_hidden?: string[]; updated_at?: string; updated_by?: string | null; venue?: string | null };
        Update: { club_name?: string; default_locale?: string; id?: number; operator_city?: string | null; operator_email?: string | null; operator_name?: string | null; operator_phone?: string | null; operator_street?: string | null; stats_hidden?: string[]; rankings_hidden?: string[]; updated_at?: string; updated_by?: string | null; venue?: string | null };
        Relationships: [];
      };
      audit_log: {
        Row: { action: string; actor_id: string | null; at: string; details: NonNullable<Json>; entity: string; entity_id: string | null; id: number };
        Insert: { action: string; actor_id?: string | null; at?: string; details?: NonNullable<Json>; entity: string; entity_id?: string | null; id?: never };
        Update: { action?: string; actor_id?: string | null; at?: string; details?: NonNullable<Json>; entity?: string; entity_id?: string | null; id?: never };
        Relationships: [];
      };
      login_failures: {
        Row: { at: string; email: string; id: number; reason: string };
        Insert: { at?: string; email: string; id?: never; reason: string };
        Update: { at?: string; email?: string; id?: never; reason?: string };
        Relationships: [];
      };
      cycle_cash: {
        Row: { cycle_id: string; buy_in: number; default_expenses: number; final_fee: number; final_payout: number[]; payout_1: number; payout_2: number; payout_3: number; payout_4: number; rebuy_fee: number; wildcard_fee: number; updated_at: string };
        Insert: { cycle_id: string; buy_in?: number; default_expenses?: number; final_fee?: number; final_payout?: number[]; payout_1?: number; payout_2?: number; payout_3?: number; payout_4?: number; rebuy_fee?: number; wildcard_fee?: number; updated_at?: string };
        Update: { cycle_id?: string; buy_in?: number; default_expenses?: number; final_fee?: number; final_payout?: number[]; payout_1?: number; payout_2?: number; payout_3?: number; payout_4?: number; rebuy_fee?: number; wildcard_fee?: number; updated_at?: string };
        Relationships: [
          { foreignKeyName: "cycle_cash_cycle_id_fkey"; columns: ["cycle_id"]; isOneToOne: true; referencedRelation: "cycles"; referencedColumns: ["id"] },
        ];
      };
      cycles: {
        Row: { created_at: string; ends_on: string | null; id: string; label: string; number: number; starts_on: string | null; status: CycleStatus; updated_at: string };
        Insert: { created_at?: string; ends_on?: string | null; id?: string; label: string; number: number; starts_on?: string | null; status?: CycleStatus; updated_at?: string };
        Update: { created_at?: string; ends_on?: string | null; id?: string; label?: string; number?: number; starts_on?: string | null; status?: CycleStatus; updated_at?: string };
        Relationships: [];
      };
      entries: {
        Row: { created_at: string; game_day_id: string; id: string; ll_played: boolean; ll_winner: boolean; out_seq: number | null; paid: boolean; player_id: string; rebuys: number; seat_no: number | null; table_no: number | null; updated_at: string };
        Insert: { created_at?: string; game_day_id: string; id?: string; ll_played?: boolean; ll_winner?: boolean; out_seq?: number | null; paid?: boolean; player_id: string; rebuys?: number; seat_no?: number | null; table_no?: number | null; updated_at?: string };
        Update: { created_at?: string; game_day_id?: string; id?: string; ll_played?: boolean; ll_winner?: boolean; out_seq?: number | null; paid?: boolean; player_id?: string; rebuys?: number; seat_no?: number | null; table_no?: number | null; updated_at?: string };
        Relationships: [
          { foreignKeyName: "entries_game_day_id_fkey"; columns: ["game_day_id"]; isOneToOne: false; referencedRelation: "game_days"; referencedColumns: ["id"] },
          { foreignKeyName: "entries_player_id_fkey"; columns: ["player_id"]; isOneToOne: false; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      game_day_cash: {
        Row: { expenses: number; expenses_note: string | null; final_pot_waived: boolean; game_day_id: string; updated_at: string; waive_reason: string | null };
        Insert: { expenses?: number; expenses_note?: string | null; final_pot_waived?: boolean; game_day_id: string; updated_at?: string; waive_reason?: string | null };
        Update: { expenses?: number; expenses_note?: string | null; final_pot_waived?: boolean; game_day_id?: string; updated_at?: string; waive_reason?: string | null };
        Relationships: [
          { foreignKeyName: "game_day_cash_game_day_id_fkey"; columns: ["game_day_id"]; isOneToOne: true; referencedRelation: "game_days"; referencedColumns: ["id"] },
        ];
      };
      game_days: {
        Row: { buy_in: number; created_at: string; cycle_id: string; final_fee: number; id: string; kind: GameDayKind; notes: string | null; number: number; participants: number | null; played_on: string | null; rebuy_fee: number; starts_at: string | null; status: GameDayStatus; updated_at: string; wildcard: boolean | null; wildcard_fee: number };
        Insert: { buy_in?: number; created_at?: string; cycle_id: string; final_fee?: number; id?: string; kind?: GameDayKind; notes?: string | null; number: number; participants?: number | null; played_on?: string | null; rebuy_fee?: number; starts_at?: string | null; status?: GameDayStatus; updated_at?: string; wildcard?: boolean | null; wildcard_fee?: number };
        Update: { buy_in?: number; created_at?: string; cycle_id?: string; final_fee?: number; id?: string; kind?: GameDayKind; notes?: string | null; number?: number; participants?: number | null; played_on?: string | null; rebuy_fee?: number; starts_at?: string | null; status?: GameDayStatus; updated_at?: string; wildcard?: boolean | null; wildcard_fee?: number };
        Relationships: [
          { foreignKeyName: "game_days_cycle_id_fkey"; columns: ["cycle_id"]; isOneToOne: false; referencedRelation: "cycles"; referencedColumns: ["id"] },
        ];
      };
      invitations: {
        Row: { accepted_at: string | null; created_at: string; email: string; id: string; invited_by: string | null; player_id: string | null; role: Role; user_id: string | null };
        Insert: { accepted_at?: string | null; created_at?: string; email: string; id?: string; invited_by?: string | null; player_id?: string | null; role?: Role; user_id?: string | null };
        Update: { accepted_at?: string | null; created_at?: string; email?: string; id?: string; invited_by?: string | null; player_id?: string | null; role?: Role; user_id?: string | null };
        Relationships: [
          { foreignKeyName: "invitations_player_id_fkey"; columns: ["player_id"]; isOneToOne: false; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      mail_settings: {
        Row: { from_email: string | null; from_name: string | null; id: number; smtp_host: string | null; smtp_password_enc: string | null; smtp_port: number | null; smtp_secure: boolean; smtp_user: string | null; updated_at: string; updated_by: string | null };
        Insert: { from_email?: string | null; from_name?: string | null; id?: number; smtp_host?: string | null; smtp_password_enc?: string | null; smtp_port?: number | null; smtp_secure?: boolean; smtp_user?: string | null; updated_at?: string; updated_by?: string | null };
        Update: { from_email?: string | null; from_name?: string | null; id?: number; smtp_host?: string | null; smtp_password_enc?: string | null; smtp_port?: number | null; smtp_secure?: boolean; smtp_user?: string | null; updated_at?: string; updated_by?: string | null };
        Relationships: [];
      };
      player_aliases: {
        Row: { alias: string; id: string; occurrences: number; player_id: string };
        Insert: { alias: string; id?: string; occurrences?: number; player_id: string };
        Update: { alias?: string; id?: string; occurrences?: number; player_id?: string };
        Relationships: [
          { foreignKeyName: "player_aliases_player_id_fkey"; columns: ["player_id"]; isOneToOne: false; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      players: {
        Row: { created_at: string; first_name: string | null; id: string; is_active: boolean; last_name: string | null; nickname: string; notes: string | null; stats_public: boolean; updated_at: string };
        Insert: { created_at?: string; first_name?: string | null; id?: string; is_active?: boolean; last_name?: string | null; nickname: string; notes?: string | null; stats_public?: boolean; updated_at?: string };
        Update: { created_at?: string; first_name?: string | null; id?: string; is_active?: boolean; last_name?: string | null; nickname?: string; notes?: string | null; stats_public?: boolean; updated_at?: string };
        Relationships: [];
      };
      profiles: {
        Row: { approved_at: string | null; approved_by: string | null; created_at: string; email: string; email_confirmed_at: string | null; privacy_accepted_at: string | null; privacy_version: string | null; first_name: string | null; id: string; last_name: string | null; locale: string; nickname: string | null; phone: string | null; player_id: string | null; role: Role; status: Status; updated_at: string };
        Insert: { approved_at?: string | null; approved_by?: string | null; created_at?: string; email: string; email_confirmed_at?: string | null; privacy_accepted_at?: string | null; privacy_version?: string | null; first_name?: string | null; id: string; last_name?: string | null; locale?: string; nickname?: string | null; phone?: string | null; player_id?: string | null; role?: Role; status?: Status; updated_at?: string };
        Update: { approved_at?: string | null; approved_by?: string | null; created_at?: string; email?: string; email_confirmed_at?: string | null; privacy_accepted_at?: string | null; privacy_version?: string | null; first_name?: string | null; id?: string; last_name?: string | null; locale?: string; nickname?: string | null; phone?: string | null; player_id?: string | null; role?: Role; status?: Status; updated_at?: string };
        Relationships: [
          { foreignKeyName: "profiles_player_id_fkey"; columns: ["player_id"]; isOneToOne: true; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      push_subscriptions: {
        Row: { auth: string; created_at: string; endpoint: string; id: string; last_used_at: string | null; p256dh: string; user_agent: string | null; user_id: string };
        Insert: { auth: string; created_at?: string; endpoint: string; id?: string; last_used_at?: string | null; p256dh: string; user_agent?: string | null; user_id: string };
        Update: { auth?: string; created_at?: string; endpoint?: string; id?: string; last_used_at?: string | null; p256dh?: string; user_agent?: string | null; user_id?: string };
        Relationships: [
          { foreignKeyName: "push_subscriptions_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      registrations: {
        Row: { created_at: string; game_day_id: string; id: string; player_id: string; rank: number | null; status: RegistrationStatus; updated_at: string };
        Insert: { created_at?: string; game_day_id: string; id?: string; player_id: string; rank?: number | null; status: RegistrationStatus; updated_at?: string };
        Update: { created_at?: string; game_day_id?: string; id?: string; player_id?: string; rank?: number | null; status?: RegistrationStatus; updated_at?: string };
        Relationships: [
          { foreignKeyName: "registrations_game_day_id_fkey"; columns: ["game_day_id"]; isOneToOne: false; referencedRelation: "game_days"; referencedColumns: ["id"] },
          { foreignKeyName: "registrations_player_id_fkey"; columns: ["player_id"]; isOneToOne: false; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      results: {
        Row: { created_at: string; game_day_id: string; id: string; lucky_loser: boolean; place: number | null; player_id: string; points: number; rebuys: number; source: ResultSource; updated_at: string };
        Insert: { created_at?: string; game_day_id: string; id?: string; lucky_loser?: boolean; place?: number | null; player_id: string; points?: number; rebuys?: number; source?: ResultSource; updated_at?: string };
        Update: { created_at?: string; game_day_id?: string; id?: string; lucky_loser?: boolean; place?: number | null; player_id?: string; points?: number; rebuys?: number; source?: ResultSource; updated_at?: string };
        Relationships: [
          { foreignKeyName: "results_game_day_id_fkey"; columns: ["game_day_id"]; isOneToOne: false; referencedRelation: "game_days"; referencedColumns: ["id"] },
          { foreignKeyName: "results_player_id_fkey"; columns: ["player_id"]; isOneToOne: false; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
      timers: {
        Row: { auto_final_table: boolean; auto_two_tables: boolean; break_ends_at: string | null; created_at: string; ends_at: string | null; fast: boolean; game_day_id: string; id: string; kind: TimerKind; level_index: number; levels: Json; remaining_ms: number | null; status: TimerStatus; updated_at: string };
        Insert: { auto_final_table?: boolean; auto_two_tables?: boolean; break_ends_at?: string | null; created_at?: string; ends_at?: string | null; fast?: boolean; game_day_id: string; id?: string; kind: TimerKind; level_index?: number; levels: Json; remaining_ms?: number | null; status?: TimerStatus; updated_at?: string };
        Update: { auto_final_table?: boolean; auto_two_tables?: boolean; break_ends_at?: string | null; created_at?: string; ends_at?: string | null; fast?: boolean; game_day_id?: string; id?: string; kind?: TimerKind; level_index?: number; levels?: Json; remaining_ms?: number | null; status?: TimerStatus; updated_at?: string };
        Relationships: [
          { foreignKeyName: "timers_game_day_id_fkey"; columns: ["game_day_id"]; isOneToOne: false; referencedRelation: "game_days"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      scrub_deleted_account: { Args: { p_user: string; p_player: string | null; p_email: string }; Returns: undefined };
      merge_players: { Args: { p_source: string; p_target: string }; Returns: undefined };
      server_now: { Args: never; Returns: string };
      player_totals: { Args: never; Returns: { games: number; last_played: string | null; player_id: string; points: number }[] };
      standings: {
        Args: { p_cycle_id?: string; p_until?: string };
        Returns: { final_tables: number; games: number; nickname: string; player_id: string; points: number; rank: number; seconds: number; thirds: number; wins: number }[];
      };
    };
    Enums: { account_status: Status; cycle_status: CycleStatus; game_day_kind: GameDayKind; game_day_status: GameDayStatus; registration_status: RegistrationStatus; timer_kind: TimerKind; timer_status: TimerStatus; blind_template_kind: BlindTemplateKind; result_source: ResultSource; user_role: Role };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];
export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type UserRole = Role;
export type AccountStatus = Status;
export type CycleStatusType = CycleStatus;
export type GameDayStatusType = GameDayStatus;
export type RegistrationStatusType = RegistrationStatus;
export type TimerKindType = TimerKind;
export type TimerStatusType = TimerStatus;
export type BlindTemplateKindType = BlindTemplateKind;
export type Standing = Database["public"]["Functions"]["standings"]["Returns"][number];
