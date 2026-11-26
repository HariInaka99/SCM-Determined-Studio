export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      approvals: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          kind: Database["public"]["Enums"]["approval_kind"]
          order_id: string | null
          payload: Json
          reason: string
          requested_by: string
          status: Database["public"]["Enums"]["approval_status"]
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          kind: Database["public"]["Enums"]["approval_kind"]
          order_id?: string | null
          payload?: Json
          reason: string
          requested_by?: string
          status?: Database["public"]["Enums"]["approval_status"]
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["approval_kind"]
          order_id?: string | null
          payload?: Json
          reason?: string
          requested_by?: string
          status?: Database["public"]["Enums"]["approval_status"]
        }
        Relationships: [
          {
            foreignKeyName: "approvals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      consumption_rules: {
        Row: {
          material_id: string
          product_id: string
          qty_per_unit: number
        }
        Insert: {
          material_id: string
          product_id: string
          qty_per_unit: number
        }
        Update: {
          material_id?: string
          product_id?: string
          qty_per_unit?: number
        }
        Relationships: [
          {
            foreignKeyName: "consumption_rules_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consumption_rules_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "consumption_rules_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          group_type: Database["public"]["Enums"]["customer_group"]
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          group_type?: Database["public"]["Enums"]["customer_group"]
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          group_type?: Database["public"]["Enums"]["customer_group"]
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      design_files: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          label: string
          order_id: string
          thumbnail_path: string | null
          url: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          order_id: string
          thumbnail_path?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          order_id?: string
          thumbnail_path?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "design_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      material_alternatives: {
        Row: {
          alternative_id: string
          material_id: string
          note: string | null
        }
        Insert: {
          alternative_id: string
          material_id: string
          note?: string | null
        }
        Update: {
          alternative_id?: string
          material_id?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_alternatives_alternative_id_fkey"
            columns: ["alternative_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_alternatives_alternative_id_fkey"
            columns: ["alternative_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_alternatives_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_alternatives_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
        ]
      }
      materials: {
        Row: {
          blocks_acceptance: boolean
          created_at: string
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["material_kind"]
          min_stock: number
          name: string
          notes: string | null
          track_per_order: boolean
          unit: string
          updated_at: string
        }
        Insert: {
          blocks_acceptance?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          kind: Database["public"]["Enums"]["material_kind"]
          min_stock?: number
          name: string
          notes?: string | null
          track_per_order?: boolean
          unit: string
          updated_at?: string
        }
        Update: {
          blocks_acceptance?: boolean
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["material_kind"]
          min_stock?: number
          name?: string
          notes?: string | null
          track_per_order?: boolean
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_counters: {
        Row: {
          last_value: number
          period: string
        }
        Insert: {
          last_value?: number
          period: string
        }
        Update: {
          last_value?: number
          period?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          fabric_material_id: string
          id: string
          line_no: number
          order_id: string
          product_id: string
          quantity: number
          recipient_label: string | null
          size: string
          size_note: string | null
          spec: Json
        }
        Insert: {
          fabric_material_id: string
          id?: string
          line_no: number
          order_id: string
          product_id: string
          quantity: number
          recipient_label?: string | null
          size: string
          size_note?: string | null
          spec?: Json
        }
        Update: {
          fabric_material_id?: string
          id?: string
          line_no?: number
          order_id?: string
          product_id?: string
          quantity?: number
          recipient_label?: string | null
          size?: string
          size_note?: string | null
          spec?: Json
        }
        Relationships: [
          {
            foreignKeyName: "order_items_fabric_material_id_fkey"
            columns: ["fabric_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_fabric_material_id_fkey"
            columns: ["fabric_material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_revisions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          order_id: string
          snapshot: Json
          summary: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          order_id: string
          snapshot: Json
          summary: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string
          snapshot?: Json
          summary?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_revisions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_revisions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_revisions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          order_id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          agreed_total: number
          cancel_reason: string | null
          chat_summary: string | null
          created_at: string
          created_by: string | null
          current_version: number
          customer_id: string
          deadline: string
          dp_amount: number
          dp_forfeited: boolean
          hold_reason: string | null
          id: string
          invoice_issued_at: string | null
          invoice_number: string | null
          material_hold: boolean
          material_hold_eta: string | null
          material_purchased_at: string | null
          notes: string | null
          on_hold: boolean
          order_number: string
          packing_exception_ok: boolean
          production_notes: string | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          agreed_total?: number
          cancel_reason?: string | null
          chat_summary?: string | null
          created_at?: string
          created_by?: string | null
          current_version?: number
          customer_id: string
          deadline: string
          dp_amount?: number
          dp_forfeited?: boolean
          hold_reason?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          material_hold?: boolean
          material_hold_eta?: string | null
          material_purchased_at?: string | null
          notes?: string | null
          on_hold?: boolean
          order_number: string
          packing_exception_ok?: boolean
          production_notes?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          agreed_total?: number
          cancel_reason?: string | null
          chat_summary?: string | null
          created_at?: string
          created_by?: string | null
          current_version?: number
          customer_id?: string
          deadline?: string
          dp_amount?: number
          dp_forfeited?: boolean
          hold_reason?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          material_hold?: boolean
          material_hold_eta?: string | null
          material_purchased_at?: string | null
          notes?: string | null
          on_hold?: boolean
          order_number?: string
          packing_exception_ok?: boolean
          production_notes?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      package_items: {
        Row: {
          id: string
          order_item_id: string
          package_id: string
          quantity: number
        }
        Insert: {
          id?: string
          order_item_id: string
          package_id: string
          quantity: number
        }
        Update: {
          id?: string
          order_item_id?: string
          package_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "package_items_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          id: string
          order_id: string
          package_no: number
          packed_by: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          order_id: string
          package_no: number
          packed_by?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          package_no?: number
          packed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      packing_checks: {
        Row: {
          checked_at: string
          checked_by: string | null
          diffs: Json
          id: string
          order_id: string
          result: Database["public"]["Enums"]["packing_result"]
        }
        Insert: {
          checked_at?: string
          checked_by?: string | null
          diffs?: Json
          id?: string
          order_id: string
          result: Database["public"]["Enums"]["packing_result"]
        }
        Update: {
          checked_at?: string
          checked_by?: string | null
          diffs?: Json
          id?: string
          order_id?: string
          result?: Database["public"]["Enums"]["packing_result"]
        }
        Relationships: [
          {
            foreignKeyName: "packing_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packing_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packing_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          bank: string | null
          id: string
          kind: Database["public"]["Enums"]["payment_kind"]
          note: string | null
          order_id: string
          received_at: string
          recorded_by: string | null
          settled_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
          validated_by: string | null
        }
        Insert: {
          amount: number
          bank?: string | null
          id?: string
          kind: Database["public"]["Enums"]["payment_kind"]
          note?: string | null
          order_id: string
          received_at?: string
          recorded_by?: string | null
          settled_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          validated_by?: string | null
        }
        Update: {
          amount?: number
          bank?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["payment_kind"]
          note?: string | null
          order_id?: string
          received_at?: string
          recorded_by?: string | null
          settled_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          size_options: string[]
          slug: string
          sort_order: number
          supports_personalization: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          size_options?: string[]
          slug: string
          sort_order?: number
          supports_personalization?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          size_options?: string[]
          slug?: string
          sort_order?: number
          supports_personalization?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      product_size_specs: {
        Row: {
          fabric_per_unit: number
          note: string | null
          product_id: string
          size: string
        }
        Insert: {
          fabric_per_unit: number
          note?: string | null
          product_id: string
          size: string
        }
        Update: {
          fabric_per_unit?: number
          note?: string | null
          product_id?: string
          size?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_size_specs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_stage_logs: {
        Row: {
          delay_note: string | null
          delay_reason: Database["public"]["Enums"]["delay_reason"] | null
          finished_at: string | null
          finished_by: string | null
          id: string
          order_id: string
          stage: Database["public"]["Enums"]["production_stage"]
          started_at: string
          started_by: string | null
        }
        Insert: {
          delay_note?: string | null
          delay_reason?: Database["public"]["Enums"]["delay_reason"] | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          order_id: string
          stage: Database["public"]["Enums"]["production_stage"]
          started_at?: string
          started_by?: string | null
        }
        Update: {
          delay_note?: string | null
          delay_reason?: Database["public"]["Enums"]["delay_reason"] | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          order_id?: string
          stage?: Database["public"]["Enums"]["production_stage"]
          started_at?: string
          started_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          technique_notes: string | null
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          technique_notes?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          technique_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      shipments: {
        Row: {
          created_by: string | null
          delivered_at: string | null
          id: string
          method: Database["public"]["Enums"]["shipment_method"]
          note: string | null
          order_id: string
          shipped_at: string
          tracking_note: string | null
        }
        Insert: {
          created_by?: string | null
          delivered_at?: string | null
          id?: string
          method: Database["public"]["Enums"]["shipment_method"]
          note?: string | null
          order_id: string
          shipped_at?: string
          tracking_note?: string | null
        }
        Update: {
          created_by?: string | null
          delivered_at?: string | null
          id?: string
          method?: Database["public"]["Enums"]["shipment_method"]
          note?: string | null
          order_id?: string
          shipped_at?: string
          tracking_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      status_transitions: {
        Row: {
          from_status: Database["public"]["Enums"]["order_status"]
          is_rollback: boolean
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          from_status: Database["public"]["Enums"]["order_status"]
          is_rollback?: boolean
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          from_status?: Database["public"]["Enums"]["order_status"]
          is_rollback?: boolean
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: []
      }
      stock_counts: {
        Row: {
          counted_by: string | null
          counted_on: string
          counted_qty: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          material_id: string
          pool: Database["public"]["Enums"]["stock_pool"]
          reason: string | null
          status: Database["public"]["Enums"]["count_status"]
          system_qty: number
          variance: number
        }
        Insert: {
          counted_by?: string | null
          counted_on?: string
          counted_qty: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          material_id: string
          pool?: Database["public"]["Enums"]["stock_pool"]
          reason?: string | null
          status: Database["public"]["Enums"]["count_status"]
          system_qty: number
          variance: number
        }
        Update: {
          counted_by?: string | null
          counted_on?: string
          counted_qty?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          material_id?: string
          pool?: Database["public"]["Enums"]["stock_pool"]
          reason?: string | null
          status?: Database["public"]["Enums"]["count_status"]
          system_qty?: number
          variance?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_counts_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_counts_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          material_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          order_id: string | null
          pool: Database["public"]["Enums"]["stock_pool"]
          quantity_delta: number
          reason: string | null
          ref_movement_id: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          material_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          order_id?: string | null
          pool?: Database["public"]["Enums"]["stock_pool"]
          quantity_delta: number
          reason?: string | null
          ref_movement_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          material_id?: string
          movement_type?: Database["public"]["Enums"]["stock_movement_type"]
          order_id?: string | null
          pool?: Database["public"]["Enums"]["stock_pool"]
          quantity_delta?: number
          reason?: string | null
          ref_movement_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_ref_movement_id_fkey"
            columns: ["ref_movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reservations: {
        Row: {
          closed_at: string | null
          created_at: string
          expires_at: string | null
          id: string
          material_id: string
          order_id: string
          quantity: number
          status: Database["public"]["Enums"]["reservation_status"]
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          material_id: string
          order_id: string
          quantity: number
          status?: Database["public"]["Enums"]["reservation_status"]
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          material_id?: string
          order_id?: string
          quantity?: number
          status?: Database["public"]["Enums"]["reservation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "v_stock_overview"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "stock_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_settings: {
        Row: {
          address: string | null
          bank_accounts: Json
          contact_whatsapp: string | null
          count_tolerance_pct: number
          dp_percent: number
          id: number
          require_second_checker: boolean
          reservation_expiry_days: number
          studio_name: string
          updated_at: string
          waste_percent: number
        }
        Insert: {
          address?: string | null
          bank_accounts?: Json
          contact_whatsapp?: string | null
          count_tolerance_pct?: number
          dp_percent?: number
          id?: number
          require_second_checker?: boolean
          reservation_expiry_days?: number
          studio_name?: string
          updated_at?: string
          waste_percent?: number
        }
        Update: {
          address?: string | null
          bank_accounts?: Json
          contact_whatsapp?: string | null
          count_tolerance_pct?: number
          dp_percent?: number
          id?: number
          require_second_checker?: boolean
          reservation_expiry_days?: number
          studio_name?: string
          updated_at?: string
          waste_percent?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_monthly_volume: {
        Row: {
          month: string | null
          orders: number | null
          pieces: number | null
        }
        Relationships: []
      }
      v_orders_production: {
        Row: {
          current_version: number | null
          customer_name: string | null
          deadline: string | null
          hold_reason: string | null
          id: string | null
          material_hold: boolean | null
          material_hold_eta: string | null
          on_hold: boolean | null
          order_number: string | null
          production_notes: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          total_pieces: number | null
          updated_at: string | null
        }
        Relationships: []
      }
      v_packing_errors_monthly: {
        Row: {
          clean_completions: number | null
          exceptions: number | null
          mismatch_attempts: number | null
          month: string | null
        }
        Relationships: []
      }
      v_production_queue: {
        Row: {
          current_version: number | null
          customer_name: string | null
          deadline: string | null
          hold_reason: string | null
          id: string | null
          material_hold: boolean | null
          material_hold_eta: string | null
          on_hold: boolean | null
          order_number: string | null
          production_notes: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          total_pieces: number | null
          updated_at: string | null
        }
        Relationships: []
      }
      v_stage_durations: {
        Row: {
          delay_note: string | null
          delay_reason: Database["public"]["Enums"]["delay_reason"] | null
          finished_at: string | null
          hours: number | null
          order_id: string | null
          stage: Database["public"]["Enums"]["production_stage"] | null
          started_at: string | null
        }
        Insert: {
          delay_note?: string | null
          delay_reason?: Database["public"]["Enums"]["delay_reason"] | null
          finished_at?: string | null
          hours?: never
          order_id?: string | null
          stage?: Database["public"]["Enums"]["production_stage"] | null
          started_at?: string | null
        }
        Update: {
          delay_note?: string | null
          delay_reason?: Database["public"]["Enums"]["delay_reason"] | null
          finished_at?: string | null
          hours?: never
          order_id?: string | null
          stage?: Database["public"]["Enums"]["production_stage"] | null
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_orders_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_stage_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_production_queue"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_overview: {
        Row: {
          available: number | null
          blocks_acceptance: boolean | null
          is_active: boolean | null
          is_low: boolean | null
          kind: Database["public"]["Enums"]["material_kind"] | null
          material_id: string | null
          min_stock: number | null
          name: string | null
          on_hand_main: number | null
          on_hand_remnant: number | null
          reserved: number | null
          track_per_order: boolean | null
          unit: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_order: { Args: { p_order_id: string }; Returns: Json }
      cancel_order: {
        Args: { p_forfeit_dp?: boolean; p_order_id: string; p_reason: string }
        Returns: undefined
      }
      check_stock: {
        Args: { p_order_id: string }
        Returns: {
          available: number
          blocks_acceptance: boolean
          material_id: string
          material_name: string
          needed: number
          on_hand: number
          reserved_other: number
          shortage: number
          unit: string
        }[]
      }
      complete_order: { Args: { p_order_id: string }; Returns: undefined }
      complete_packing: { Args: { p_order_id: string }; Returns: Json }
      create_draft_order: {
        Args: {
          p_agreed_total: number
          p_chat_summary: string
          p_customer_id: string
          p_deadline: string
          p_items: Json
          p_notes: string
          p_production_notes: string
        }
        Returns: Json
      }
      decide_approval: {
        Args: { p_approval_id: string; p_approve: boolean; p_note?: string }
        Returns: Json
      }
      has_any_role: {
        Args: { p_roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      has_role: {
        Args: { p_role: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      mark_materials_purchased: {
        Args: { p_at?: string; p_order_id: string }
        Returns: undefined
      }
      preview_stock: {
        Args: { p_items: Json; p_order_id?: string }
        Returns: Json
      }
      record_movement: {
        Args: {
          p_material_id: string
          p_order_id?: string
          p_quantity: number
          p_reason?: string
          p_type: Database["public"]["Enums"]["stock_movement_type"]
        }
        Returns: Json
      }
      record_payment: {
        Args: {
          p_amount: number
          p_bank?: string
          p_kind: Database["public"]["Enums"]["payment_kind"]
          p_note?: string
          p_order_id: string
        }
        Returns: string
      }
      reject_payment: {
        Args: { p_note: string; p_payment_id: string }
        Returns: undefined
      }
      release_hold: { Args: { p_order_id: string }; Returns: undefined }
      request_late_revision: {
        Args: {
          p_changes: Json
          p_loss_note: string
          p_order_id: string
          p_summary: string
        }
        Returns: string
      }
      request_override: {
        Args: { p_eta: string; p_order_id: string; p_reason: string }
        Returns: string
      }
      request_packing_exception: {
        Args: { p_order_id: string; p_reason: string }
        Returns: string
      }
      revise_order: {
        Args: {
          p_agreed_total: number
          p_deadline: string
          p_expected_version: number
          p_items: Json
          p_order_id: string
          p_production_notes: string
          p_summary: string
        }
        Returns: Json
      }
      rollback_status: {
        Args: {
          p_order_id: string
          p_reason: string
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      save_package: {
        Args: { p_items: Json; p_order_id: string; p_package_no: number }
        Returns: string
      }
      set_hold: {
        Args: { p_order_id: string; p_reason: string }
        Returns: undefined
      }
      set_user_active: {
        Args: { p_active: boolean; p_user_id: string }
        Returns: undefined
      }
      settle_payment: { Args: { p_payment_id: string }; Returns: Json }
      ship_order: {
        Args: {
          p_method: Database["public"]["Enums"]["shipment_method"]
          p_note?: string
          p_order_id: string
          p_tracking?: string
        }
        Returns: Json
      }
      start_cutting: {
        Args: {
          p_allow_negative?: boolean
          p_confirm_no_remnant?: boolean
          p_order_id: string
          p_remnants?: Json
          p_usage: Json
        }
        Returns: Json
      }
      submit_count: {
        Args: {
          p_counted: number
          p_material_id: string
          p_pool: Database["public"]["Enums"]["stock_pool"]
          p_reason?: string
        }
        Returns: Json
      }
      transition_status: {
        Args: {
          p_delay?: Database["public"]["Enums"]["delay_reason"]
          p_delay_note?: string
          p_order_id: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      verify_packing: { Args: { p_order_id: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "produksi" | "pemilik"
      approval_kind:
        | "stock_override"
        | "late_revision"
        | "count_variance"
        | "packing_exception"
      approval_status: "pending" | "approved" | "rejected"
      count_status: "applied" | "pending_approval" | "rejected"
      customer_group:
        | "community"
        | "campus"
        | "institution"
        | "brand"
        | "individual"
        | "other"
      delay_reason:
        | "seamstress_capacity"
        | "drying_weather"
        | "waiting_material"
        | "revision"
        | "other"
      material_kind:
        | "fabric"
        | "ink"
        | "dtf_film"
        | "transfer_paper"
        | "thread"
        | "accessory"
        | "other"
      order_status:
        | "draft"
        | "accepted"
        | "dp_received"
        | "spk_issued"
        | "cutting"
        | "decorating"
        | "sewing"
        | "qc_packing"
        | "awaiting_final_payment"
        | "ready_to_ship"
        | "shipped"
        | "completed"
        | "cancelled"
      packing_result: "match" | "mismatch" | "exception"
      payment_kind: "dp" | "final"
      payment_status: "proof_received" | "settled" | "rejected"
      production_stage: "cutting" | "decorating" | "sewing" | "qc_packing"
      reservation_status: "active" | "released" | "consumed"
      shipment_method:
        | "cargo"
        | "lalamove"
        | "gocar"
        | "hand_delivery"
        | "customer_pickup"
      stock_movement_type:
        | "purchase_in"
        | "cutting_out"
        | "remnant_in"
        | "remnant_used"
        | "adjustment"
      stock_pool: "main" | "remnant"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "produksi", "pemilik"],
      approval_kind: [
        "stock_override",
        "late_revision",
        "count_variance",
        "packing_exception",
      ],
      approval_status: ["pending", "approved", "rejected"],
      count_status: ["applied", "pending_approval", "rejected"],
      customer_group: [
        "community",
        "campus",
        "institution",
        "brand",
        "individual",
        "other",
      ],
      delay_reason: [
        "seamstress_capacity",
        "drying_weather",
        "waiting_material",
        "revision",
        "other",
      ],
      material_kind: [
        "fabric",
        "ink",
        "dtf_film",
        "transfer_paper",
        "thread",
        "accessory",
        "other",
      ],
      order_status: [
        "draft",
        "accepted",
        "dp_received",
        "spk_issued",
        "cutting",
        "decorating",
        "sewing",
        "qc_packing",
        "awaiting_final_payment",
        "ready_to_ship",
        "shipped",
        "completed",
        "cancelled",
      ],
      packing_result: ["match", "mismatch", "exception"],
      payment_kind: ["dp", "final"],
      payment_status: ["proof_received", "settled", "rejected"],
      production_stage: ["cutting", "decorating", "sewing", "qc_packing"],
      reservation_status: ["active", "released", "consumed"],
      shipment_method: [
        "cargo",
        "lalamove",
        "gocar",
        "hand_delivery",
        "customer_pickup",
      ],
      stock_movement_type: [
        "purchase_in",
        "cutting_out",
        "remnant_in",
        "remnant_used",
        "adjustment",
      ],
      stock_pool: ["main", "remnant"],
    },
  },
} as const
