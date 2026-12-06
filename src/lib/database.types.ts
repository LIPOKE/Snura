
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activities": {
                  Row: {
                    "created_at": string,"ends_at": string,"id": string,"note": string | null,"starts_at": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at": string,"id"?: string,"note"?: string | null,"starts_at": string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string,"id"?: string,"note"?: string | null,"starts_at"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_admins": {
                  Row: {
                    "user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "user_id": string
                  }
                  Update: {
                    "user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"group_id": string | null,"id": number,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"at"?: string,"group_id"?: string | null,"id"?: never,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"at"?: string,"group_id"?: string | null,"id"?: never,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"event_participants": {
                  Row: {
                    "confirmed_by": string | null,"event_id": string,"responded_at": string | null,"status": Database["public"]['Enums']["participant_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_by"?: string | null,"event_id": string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["participant_status"],"user_id": string
                  }
                  Update: {
                    "confirmed_by"?: string | null,"event_id"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["participant_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_participants_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_participants_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_participants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "city": string | null,"created_at": string,"created_by": string | null,"ends_at": string | null,"group_id": string,"id": string,"note": string | null,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"group_id": string,"id"?: string,"note"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"title": string,"type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "city"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"group_id"?: string,"id"?: string,"note"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "created_at": string,"default_fee_guest_cents": number | null,"default_fee_musician_cents": number | null,"default_fee_production_cents": number | null,"group_id": string,"roles": (Database["public"]['Enums']["member_role"])[],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_fee_guest_cents"?: number | null,"default_fee_musician_cents"?: number | null,"default_fee_production_cents"?: number | null,"group_id": string,"roles": (Database["public"]['Enums']["member_role"])[],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"default_fee_guest_cents"?: number | null,"default_fee_musician_cents"?: number | null,"default_fee_production_cents"?: number | null,"group_id"?: string,"roles"?: (Database["public"]['Enums']["member_role"])[],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"full_name": string | null,"group_id": string,"id": string,"invited_by": string | null,"roles": (Database["public"]['Enums']["member_role"])[],"status": Database["public"]['Enums']["invitation_status"],"token_hash": string,"accept_invitation_row": string | null
                  }
                  ComputedFields: "accept_invitation_row"
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"full_name"?: string | null,"group_id": string,"id"?: string,"invited_by"?: string | null,"roles": (Database["public"]['Enums']["member_role"])[],"status"?: Database["public"]['Enums']["invitation_status"],"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"full_name"?: string | null,"group_id"?: string,"id"?: string,"invited_by"?: string | null,"roles"?: (Database["public"]['Enums']["member_role"])[],"status"?: Database["public"]['Enums']["invitation_status"],"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles_private": {
                  Row: {
                    "address": string | null,"birth_date": string | null,"business_name": string | null,"dic": string | null,"iban": string | null,"ico": string | null,"license_plate": string | null,"settlement_type": Database["public"]['Enums']["settlement_type"],"updated_at": string,"user_id": string,"vehicle_consumption_l100": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"birth_date"?: string | null,"business_name"?: string | null,"dic"?: string | null,"iban"?: string | null,"ico"?: string | null,"license_plate"?: string | null,"settlement_type"?: Database["public"]['Enums']["settlement_type"],"updated_at"?: string,"user_id": string,"vehicle_consumption_l100"?: number | null
                  }
                  Update: {
                    "address"?: string | null,"birth_date"?: string | null,"business_name"?: string | null,"dic"?: string | null,"iban"?: string | null,"ico"?: string | null,"license_plate"?: string | null,"settlement_type"?: Database["public"]['Enums']["settlement_type"],"updated_at"?: string,"user_id"?: string,"vehicle_consumption_l100"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_private_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"accept_invitation_by_id":
{ Args: { "p_id": string }; Returns: string
                           },
"accept_invitation_row":
{ Args: { "p_inv": Omit<Database["public"]['Tables']["invitations"]['Row'], Database["public"]['Tables']["invitations"]['ComputedFields']> }; Returns: string
                           },
"access_level":
{ Args: { "p_group": string }; Returns: number
                           },
"create_group":
{ Args: { "p_name": string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_email": string,"p_full_name"?: string,"p_group": string,"p_roles": (Database["public"]['Enums']["member_role"])[] }; Returns: string
                           },
"event_group":
{ Args: { "p_event": string }; Returns: string
                           },
"get_member_private":
{ Args: { "p_group"?: string,"p_user": string }; Returns: {
              "address": string | null,
"birth_date": string | null,
"business_name": string | null,
"dic": string | null,
"iban": string | null,
"ico": string | null,
"license_plate": string | null,
"settlement_type": Database["public"]['Enums']["settlement_type"],
"updated_at": string,
"user_id": string,
"vehicle_consumption_l100": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "profiles_private"
        isOneToOne: false
        isSetofReturn: true
      } },
"group_busy":
{ Args: { "p_from": string,"p_group": string,"p_to": string }; Returns: {
              "ends_at": string,"starts_at": string,"user_id": string
            }[]
                           },
"invitation_preview":
{ Args: { "p_token": string }; Returns: {
              "email": string,"expires_at": string,"group_name": string,"roles": (Database["public"]['Enums']["member_role"])[],"status": Database["public"]['Enums']["invitation_status"]
            }[]
                           },
"is_app_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_manager":
{ Args: { "p_group": string }; Returns: boolean
                           },
"is_manager_of":
{ Args: { "p_user": string }; Returns: boolean
                           },
"is_member":
{ Args: { "p_group": string }; Returns: boolean
                           },
"member_fees":
{ Args: { "p_group": string }; Returns: {
              "default_fee_guest_cents": number,"default_fee_musician_cents": number,"default_fee_production_cents": number,"user_id": string
            }[]
                           },
"my_pending_invitations":
{ Args: Record<PropertyKey, never>; Returns: {
              "expires_at": string,"group_name": string,"id": string,"roles": (Database["public"]['Enums']["member_role"])[]
            }[]
                           },
"my_roles":
{ Args: { "p_group": string }; Returns: (Database["public"]['Enums']["member_role"])[]
                           },
"propose_event":
{ Args: { "p_city"?: string,"p_ends_at": string,"p_group": string,"p_note"?: string,"p_participants": (string)[],"p_starts_at": string,"p_title": string,"p_type"?: string }; Returns: string
                           },
"recompute_event_status":
{ Args: { "p_event": string }; Returns: undefined
                           },
"shares_group_with":
{ Args: { "p_user": string }; Returns: boolean
                           }
          }
          Enums: {
            "event_status": "navrh"|"potvrdene"|"zazmluvnene"|"odohrane"|"vyuctovane"|"zrusene","invitation_status": "caka"|"prijata"|"zrusena"|"expirovana","member_role": "herec"|"manazer"|"produkcia"|"hudobnik"|"host","participant_status": "caka"|"potvrdil"|"odmietol","settlement_type": "zmluva"|"faktura"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "event_status": ["navrh", "potvrdene", "zazmluvnene", "odohrane", "vyuctovane", "zrusene"],"invitation_status": ["caka", "prijata", "zrusena", "expirovana"],"member_role": ["herec", "manazer", "produkcia", "hudobnik", "host"],"participant_status": ["caka", "potvrdil", "odmietol"],"settlement_type": ["zmluva", "faktura"]
          }
        }
} as const
