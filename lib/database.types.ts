// Aus Supabase generiert (generate_typescript_types) und auf die benötigten Hilfstypen gekürzt.
// Nach Schemaänderungen neu erzeugen.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Role = "user" | "admin" | "superadmin";
type Status = "pending" | "active" | "blocked";

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      app_settings: {
        Row: { club_name: string; default_locale: string; id: number; updated_at: string; updated_by: string | null; venue: string | null };
        Insert: { club_name?: string; default_locale?: string; id?: number; updated_at?: string; updated_by?: string | null; venue?: string | null };
        Update: { club_name?: string; default_locale?: string; id?: number; updated_at?: string; updated_by?: string | null; venue?: string | null };
        Relationships: [];
      };
      audit_log: {
        Row: { action: string; actor_id: string | null; at: string; details: NonNullable<Json>; entity: string; entity_id: string | null; id: number };
        Insert: { action: string; actor_id?: string | null; at?: string; details?: NonNullable<Json>; entity: string; entity_id?: string | null; id?: never };
        Update: { action?: string; actor_id?: string | null; at?: string; details?: NonNullable<Json>; entity?: string; entity_id?: string | null; id?: never };
        Relationships: [];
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
      players: {
        Row: { created_at: string; first_name: string | null; id: string; is_active: boolean; last_name: string | null; nickname: string; notes: string | null; updated_at: string };
        Insert: { created_at?: string; first_name?: string | null; id?: string; is_active?: boolean; last_name?: string | null; nickname: string; notes?: string | null; updated_at?: string };
        Update: { created_at?: string; first_name?: string | null; id?: string; is_active?: boolean; last_name?: string | null; nickname?: string; notes?: string | null; updated_at?: string };
        Relationships: [];
      };
      profiles: {
        Row: { approved_at: string | null; approved_by: string | null; created_at: string; email: string; first_name: string | null; id: string; last_name: string | null; locale: string; nickname: string | null; phone: string | null; player_id: string | null; role: Role; status: Status; updated_at: string };
        Insert: { approved_at?: string | null; approved_by?: string | null; created_at?: string; email: string; first_name?: string | null; id: string; last_name?: string | null; locale?: string; nickname?: string | null; phone?: string | null; player_id?: string | null; role?: Role; status?: Status; updated_at?: string };
        Update: { approved_at?: string | null; approved_by?: string | null; created_at?: string; email?: string; first_name?: string | null; id?: string; last_name?: string | null; locale?: string; nickname?: string | null; phone?: string | null; player_id?: string | null; role?: Role; status?: Status; updated_at?: string };
        Relationships: [
          { foreignKeyName: "profiles_player_id_fkey"; columns: ["player_id"]; isOneToOne: true; referencedRelation: "players"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { account_status: Status; user_role: Role };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];
export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type UserRole = Role;
export type AccountStatus = Status;
