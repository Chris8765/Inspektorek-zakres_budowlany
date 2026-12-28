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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      buildings: {
        Row: {
          address: string
          created_at: string
          id: string
          kind: string
          photo: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          id?: string
          kind?: string
          photo?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          kind?: string
          photo?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      defect_presets: {
        Row: {
          created_at: string
          element: string
          id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          element?: string
          id?: string
          text: string
          user_id?: string
        }
        Update: {
          created_at?: string
          element?: string
          id?: string
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      inspection_items: {
        Row: {
          category: string
          condition: string
          created_at: string
          element: string
          id: string
          inspection_id: string
          photos: NonNullable<Json>
          position: number
          remarks: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          condition?: string
          created_at?: string
          element?: string
          id?: string
          inspection_id: string
          photos?: NonNullable<Json>
          position?: number
          remarks?: string
          user_id?: string
        }
        Update: {
          category?: string
          condition?: string
          created_at?: string
          element?: string
          id?: string
          inspection_id?: string
          photos?: NonNullable<Json>
          position?: number
          remarks?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspection_items_inspection_id_fkey"
            columns: ["inspection_id"]
            isOneToOne: false
            referencedRelation: "inspections"
            referencedColumns: ["id"]
          },
        ]
      }
      inspections: {
        Row: {
          aesthetics: NonNullable<Json>
          attachments: NonNullable<Json>
          building_id: string
          conclusions: string
          construction_types: string[]
          created_at: string
          hidden_tech: string[]
          id: string
          inspection_date: string
          inspector: NonNullable<Json>
          kind: string
          next_inspection_date: string | null
          number: string
          owner_address: string
          owner_name: string
          owner_phone: string
          previous_defects: string
          previous_inspection_date: string | null
          recommendations_html: string
          repairs_done: string
          reported_defects: string
          signature: string | null
          tech: NonNullable<Json>
          unresolved: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aesthetics?: NonNullable<Json>
          attachments?: NonNullable<Json>
          building_id: string
          conclusions?: string
          construction_types?: string[]
          created_at?: string
          hidden_tech?: string[]
          id?: string
          inspection_date?: string
          inspector?: NonNullable<Json>
          kind?: string
          next_inspection_date?: string | null
          number?: string
          owner_address?: string
          owner_name?: string
          owner_phone?: string
          previous_defects?: string
          previous_inspection_date?: string | null
          recommendations_html?: string
          repairs_done?: string
          reported_defects?: string
          signature?: string | null
          tech?: NonNullable<Json>
          unresolved?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          aesthetics?: NonNullable<Json>
          attachments?: NonNullable<Json>
          building_id?: string
          conclusions?: string
          construction_types?: string[]
          created_at?: string
          hidden_tech?: string[]
          id?: string
          inspection_date?: string
          inspector?: NonNullable<Json>
          kind?: string
          next_inspection_date?: string | null
          number?: string
          owner_address?: string
          owner_name?: string
          owner_phone?: string
          previous_defects?: string
          previous_inspection_date?: string | null
          recommendations_html?: string
          repairs_done?: string
          reported_defects?: string
          signature?: string | null
          tech?: NonNullable<Json>
          unresolved?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inspections_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          license_no: string
          membership_no: string
          phone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          license_no?: string
          membership_no?: string
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          license_no?: string
          membership_no?: string
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
