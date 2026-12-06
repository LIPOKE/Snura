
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
                },"budget_ledger": {
                  Row: {
                    "amount_cents": number,"created_at": string,"created_by": string | null,"description": string | null,"entry_date": string,"event_id": string | null,"group_id": string,"id": string,"type": Database["public"]['Enums']["ledger_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"entry_date"?: string,"event_id"?: string | null,"group_id": string,"id"?: string,"type": Database["public"]['Enums']["ledger_type"]
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"entry_date"?: string,"event_id"?: string | null,"group_id"?: string,"id"?: string,"type"?: Database["public"]['Enums']["ledger_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_ledger_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budget_ledger_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budget_ledger_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_feeds": {
                  Row: {
                    "created_at": string,"token_hash": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token_hash": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"token_hash"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_feeds_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contract_templates": {
                  Row: {
                    "created_at": string,"file_name": string,"group_id": string,"id": string,"storage_path": string | null,"uploaded_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_name": string,"group_id": string,"id"?: string,"storage_path"?: string | null,"uploaded_by"?: string | null,"version": number
                  }
                  Update: {
                    "created_at"?: string,"file_name"?: string,"group_id"?: string,"id"?: string,"storage_path"?: string | null,"uploaded_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "contract_templates_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contract_templates_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"created_by": string | null,"event_id": string | null,"file_name": string,"group_id": string,"id": string,"items": NonNullable<Json>,"period": string | null,"role": string,"status": Database["public"]['Enums']["document_status"],"storage_path": string | null,"template_id": string | null,"total_cents": number,"type": Database["public"]['Enums']["document_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"file_name": string,"group_id": string,"id"?: string,"items"?: NonNullable<Json>,"period"?: string | null,"role": string,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string | null,"template_id"?: string | null,"total_cents": number,"type": Database["public"]['Enums']["document_type"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"event_id"?: string | null,"file_name"?: string,"group_id"?: string,"id"?: string,"items"?: NonNullable<Json>,"period"?: string | null,"role"?: string,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string | null,"template_id"?: string | null,"total_cents"?: number,"type"?: Database["public"]['Enums']["document_type"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "contract_templates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_finance": {
                  Row: {
                    "ads_cents": number,"cooperation": Database["public"]['Enums']["cooperation_type"] | null,"event_id": string,"guest_fee_cents": number,"musician_fee_cents": number,"production_fee_cents": number,"rent_or_fixed_cents": number,"ticket_seller": Database["public"]['Enums']["ticket_seller"],"ticketing_shared": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ads_cents"?: number,"cooperation"?: Database["public"]['Enums']["cooperation_type"] | null,"event_id": string,"guest_fee_cents"?: number,"musician_fee_cents"?: number,"production_fee_cents"?: number,"rent_or_fixed_cents"?: number,"ticket_seller"?: Database["public"]['Enums']["ticket_seller"],"ticketing_shared"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "ads_cents"?: number,"cooperation"?: Database["public"]['Enums']["cooperation_type"] | null,"event_id"?: string,"guest_fee_cents"?: number,"musician_fee_cents"?: number,"production_fee_cents"?: number,"rent_or_fixed_cents"?: number,"ticket_seller"?: Database["public"]['Enums']["ticket_seller"],"ticketing_shared"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_finance_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_participants": {
                  Row: {
                    "asked_at": string,"confirmed_by": string | null,"event_id": string,"responded_at": string | null,"status": Database["public"]['Enums']["participant_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asked_at"?: string,"confirmed_by"?: string | null,"event_id": string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["participant_status"],"user_id": string
                  }
                  Update: {
                    "asked_at"?: string,"confirmed_by"?: string | null,"event_id"?: string,"responded_at"?: string | null,"status"?: Database["public"]['Enums']["participant_status"],"user_id"?: string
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
                },"event_payouts": {
                  Row: {
                    "event_id": string,"payout_cents": number,"share_cents": number,"travel_cents": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"payout_cents": number,"share_cents": number,"travel_cents": number,"user_id": string
                  }
                  Update: {
                    "event_id"?: string,"payout_cents"?: number,"share_cents"?: number,"travel_cents"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_payouts_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_payouts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_settlements": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"event_id": string,"result": Json | null,"revenue_cents": number,"ticketing_cents": number,"tickets_sold": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"event_id": string,"result"?: Json | null,"revenue_cents"?: number,"ticketing_cents"?: number,"tickets_sold"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"event_id"?: string,"result"?: Json | null,"revenue_cents"?: number,"ticketing_cents"?: number,"tickets_sold"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_settlements_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_settlements_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "city": string | null,"contact": string | null,"contract_status": Database["public"]['Enums']["contract_status"],"created_at": string,"created_by": string | null,"ends_at": string | null,"external_sound": boolean | null,"group_id": string,"guest_name": string | null,"guest_user_id": string | null,"id": string,"musician_name": string | null,"musician_user_id": string | null,"note": string | null,"partner": string | null,"production_user_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"tech_requirements_met": boolean | null,"title": string,"type": string,"updated_at": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"contact"?: string | null,"contract_status"?: Database["public"]['Enums']["contract_status"],"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"external_sound"?: boolean | null,"group_id": string,"guest_name"?: string | null,"guest_user_id"?: string | null,"id"?: string,"musician_name"?: string | null,"musician_user_id"?: string | null,"note"?: string | null,"partner"?: string | null,"production_user_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"tech_requirements_met"?: boolean | null,"title": string,"type"?: string,"updated_at"?: string,"venue"?: string | null
                  }
                  Update: {
                    "city"?: string | null,"contact"?: string | null,"contract_status"?: Database["public"]['Enums']["contract_status"],"created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"external_sound"?: boolean | null,"group_id"?: string,"guest_name"?: string | null,"guest_user_id"?: string | null,"id"?: string,"musician_name"?: string | null,"musician_user_id"?: string | null,"note"?: string | null,"partner"?: string | null,"production_user_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"tech_requirements_met"?: boolean | null,"title"?: string,"type"?: string,"updated_at"?: string,"venue"?: string | null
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
    },{
      foreignKeyName: "events_guest_user_id_fkey"
      columns: ["guest_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_musician_user_id_fkey"
      columns: ["musician_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_production_user_id_fkey"
      columns: ["production_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_cents": number,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string,"event_id": string | null,"group_id": string,"id": string,"item": string,"paid_by": string | null,"receipt_path": string | null,"reimbursed_at": string | null,"reimbursed_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string,"event_id"?: string | null,"group_id": string,"id"?: string,"item": string,"paid_by"?: string | null,"receipt_path"?: string | null,"reimbursed_at"?: string | null,"reimbursed_by"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string,"event_id"?: string | null,"group_id"?: string,"id"?: string,"item"?: string,"paid_by"?: string | null,"receipt_path"?: string | null,"reimbursed_at"?: string | null,"reimbursed_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_reimbursed_by_fkey"
      columns: ["reimbursed_by"]
isOneToOne: false
      referencedRelation: "profiles"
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
                    "billing_address": string | null,"billing_dic": string | null,"billing_ico": string | null,"billing_name": string | null,"billing_signatory": string | null,"created_at": string,"created_by": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_address"?: string | null,"billing_dic"?: string | null,"billing_ico"?: string | null,"billing_name"?: string | null,"billing_signatory"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "billing_address"?: string | null,"billing_dic"?: string | null,"billing_ico"?: string | null,"billing_name"?: string | null,"billing_signatory"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string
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
                },"monthly_settlements": {
                  Row: {
                    "closed_at": string,"closed_by": string | null,"group_id": string,"month": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string,"closed_by"?: string | null,"group_id": string,"month": string
                  }
                  Update: {
                    "closed_at"?: string,"closed_by"?: string | null,"group_id"?: string,"month"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "monthly_settlements_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monthly_settlements_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe_key": string,"group_id": string | null,"id": string,"kind": string,"read_at": string | null,"title": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"dedupe_key": string,"group_id"?: string | null,"id"?: string,"kind": string,"read_at"?: string | null,"title": string,"url"?: string | null,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string,"group_id"?: string | null,"id"?: string,"kind"?: string,"read_at"?: string | null,"title"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"outbox": {
                  Row: {
                    "body": string,"cancelled_at": string | null,"created_at": string,"document_ids": (string)[],"group_id": string,"id": string,"sent_at": string | null,"sent_by": string | null,"subject": string,"to_email": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"cancelled_at"?: string | null,"created_at"?: string,"document_ids"?: (string)[],"group_id": string,"id"?: string,"sent_at"?: string | null,"sent_by"?: string | null,"subject": string,"to_email": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"cancelled_at"?: string | null,"created_at"?: string,"document_ids"?: (string)[],"group_id"?: string,"id"?: string,"sent_at"?: string | null,"sent_by"?: string | null,"subject"?: string,"to_email"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outbox_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outbox_sent_by_fkey"
      columns: ["sent_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outbox_user_id_fkey"
      columns: ["user_id"]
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
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"travel_claims": {
                  Row: {
                    "consumption_l100": number,"event_id": string,"fuel_price_cents": number,"id": string,"km": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consumption_l100": number,"event_id": string,"fuel_price_cents": number,"id"?: string,"km": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "consumption_l100"?: number,"event_id"?: string,"fuel_price_cents"?: number,"id"?: string,"km"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "travel_claims_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "travel_claims_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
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
"cancel_event":
{ Args: { "p_event": string,"p_expense_ids"?: (string)[] }; Returns: number
                           },
"close_month":
{ Args: { "p_group": string,"p_month": string }; Returns: undefined
                           },
"close_settlement":
{ Args: { "p_event": string,"p_payouts": Json,"p_remainder_cents": number,"p_result": Json }; Returns: undefined
                           },
"create_group":
{ Args: { "p_name": string }; Returns: string
                           },
"create_invitation":
{ Args: { "p_email": string,"p_full_name"?: string,"p_group": string,"p_roles": (Database["public"]['Enums']["member_role"])[] }; Returns: string
                           },
"delete_calendar_feed":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"event_access_level":
{ Args: { "p_event": string }; Returns: number
                           },
"event_group":
{ Args: { "p_event": string }; Returns: string
                           },
"event_month":
{ Args: { "p_starts": string }; Returns: string
                           },
"generate_reminders":
{ Args: { "p_now"?: string }; Returns: {
              "body": string,
"created_at": string,
"dedupe_key": string,
"group_id": string | null,
"id": string,
"kind": string,
"read_at": string | null,
"title": string,
"url": string | null,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "notifications"
        isOneToOne: false
        isSetofReturn: true
      } },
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
"is_event_manager":
{ Args: { "p_event": string }; Returns: boolean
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
"is_month_closed":
{ Args: { "p_group": string,"p_month": string }; Returns: boolean
                           },
"is_settlement_closed":
{ Args: { "p_event": string }; Returns: boolean
                           },
"member_fees":
{ Args: { "p_group": string }; Returns: {
              "default_fee_guest_cents": number,"default_fee_musician_cents": number,"default_fee_production_cents": number,"user_id": string
            }[]
                           },
"my_event_fee":
{ Args: { "p_event": string }; Returns: {
              "fee_cents": number,"role": string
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
"reopen_month":
{ Args: { "p_group": string,"p_month": string }; Returns: undefined
                           },
"reopen_settlement":
{ Args: { "p_event": string }; Returns: undefined
                           },
"rotate_calendar_feed":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"shares_group_with":
{ Args: { "p_user": string }; Returns: boolean
                           }
          }
          Enums: {
            "contract_status": "nepodpisana"|"odoslana"|"podpisana","cooperation_type": "najom"|"80_20"|"70_30"|"fixna","document_status": "vytvoreny"|"zruseny","document_type": "zmluva"|"podklad_faktura","event_status": "navrh"|"potvrdene"|"zazmluvnene"|"odohrane"|"vyuctovane"|"zrusene","expense_category": "ubytovanie"|"stravne"|"doprava"|"technika"|"propagacia"|"kancelaria"|"ine","invitation_status": "caka"|"prijata"|"zrusena"|"expirovana","ledger_type": "zvysok"|"zrusene"|"prenos"|"vydavok","member_role": "herec"|"manazer"|"produkcia"|"hudobnik"|"host","participant_status": "caka"|"potvrdil"|"odmietol","settlement_type": "zmluva"|"faktura","ticket_seller": "my"|"oni"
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
            "contract_status": ["nepodpisana", "odoslana", "podpisana"],"cooperation_type": ["najom", "80_20", "70_30", "fixna"],"document_status": ["vytvoreny", "zruseny"],"document_type": ["zmluva", "podklad_faktura"],"event_status": ["navrh", "potvrdene", "zazmluvnene", "odohrane", "vyuctovane", "zrusene"],"expense_category": ["ubytovanie", "stravne", "doprava", "technika", "propagacia", "kancelaria", "ine"],"invitation_status": ["caka", "prijata", "zrusena", "expirovana"],"ledger_type": ["zvysok", "zrusene", "prenos", "vydavok"],"member_role": ["herec", "manazer", "produkcia", "hudobnik", "host"],"participant_status": ["caka", "potvrdil", "odmietol"],"settlement_type": ["zmluva", "faktura"],"ticket_seller": ["my", "oni"]
          }
        }
} as const
