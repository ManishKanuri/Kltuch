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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      access_requests: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: Database["public"]["Enums"]["role"] | null
          school_name: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: Database["public"]["Enums"]["role"] | null
          school_name?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: Database["public"]["Enums"]["role"] | null
          school_name?: string | null
          status?: string
        }
        Relationships: []
      }
      assessments: {
        Row: {
          class_id: string
          created_at: string
          date: string
          id: string
          ratings: NonNullable<Json>
          student_id: string | null
          student_name: string
          term: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          date: string
          id?: string
          ratings: NonNullable<Json>
          student_id?: string | null
          student_name: string
          term: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          date?: string
          id?: string
          ratings?: NonNullable<Json>
          student_id?: string | null
          student_name?: string
          term?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellations: {
        Row: {
          cancelled_by: Database["public"]["Enums"]["cancelled_by"]
          created_at: string
          id: string
          reason: string
          rescheduled_date: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_by: Database["public"]["Enums"]["cancelled_by"]
          created_at?: string
          id?: string
          reason: string
          rescheduled_date?: string | null
          session_id: string
        }
        Update: {
          cancelled_by?: Database["public"]["Enums"]["cancelled_by"]
          created_at?: string
          id?: string
          reason?: string
          rescheduled_date?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_assessments: {
        Row: {
          assessment: string
          avg_seconds: number | null
          created_at: string
          grade: number
          id: string
          remarks: string | null
          school_id: string
          section: string
          sheet_row: number | null
          status: string
          students_assessed: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment: string
          avg_seconds?: number | null
          created_at?: string
          grade: number
          id?: string
          remarks?: string | null
          school_id: string
          section: string
          sheet_row?: number | null
          status: string
          students_assessed?: number | null
          updated_at?: string
        }
        Update: {
          assessment?: string
          avg_seconds?: number | null
          created_at?: string
          grade?: number
          id?: string
          remarks?: string | null
          school_id?: string
          section?: string
          sheet_row?: number | null
          status?: string
          students_assessed?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_assessments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      class_schedule: {
        Row: {
          class_id: string
          created_at: string
          id: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          start_time: string
          weekday: number
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_schedule_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          class_name: string
          coach_id: string
          created_at: string
          id: string
          school_id: string
          section: string
          sport: Database["public"]["Enums"]["sport"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_name: string
          coach_id: string
          created_at?: string
          id?: string
          school_id: string
          section: string
          sport: Database["public"]["Enums"]["sport"]
          updated_at?: string
        }
        Update: {
          class_name?: string
          coach_id?: string
          created_at?: string
          id?: string
          school_id?: string
          section?: string
          sport?: Database["public"]["Enums"]["sport"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_attendance: {
        Row: {
          coach_id: string
          created_at: string
          date: string
          id: string
          present: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          coach_id: string
          created_at?: string
          date: string
          id?: string
          present?: boolean
          status: string
        }
        Update: {
          coach_id?: string
          created_at?: string
          date?: string
          id?: string
          present?: boolean
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_attendance_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
        ]
      }
      coaches: {
        Row: {
          achievements: string[]
          assigned_school_id: string
          bio: string | null
          created_at: string
          end_date: string | null
          experience_years: number | null
          full_name: string | null
          headline: string | null
          id: string
          joining_date: string | null
          name: string
          phone: string
          photo_url: string | null
          qualification: string | null
          qualifications: string[]
          rating: number
          specialisation: string | null
          sport: Database["public"]["Enums"]["sport"] | null
          status: Database["public"]["Enums"]["coach_status"]
          team_order: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achievements?: string[]
          assigned_school_id: string
          bio?: string | null
          created_at?: string
          end_date?: string | null
          experience_years?: number | null
          full_name?: string | null
          headline?: string | null
          id?: string
          joining_date?: string | null
          name: string
          phone: string
          photo_url?: string | null
          qualification?: string | null
          qualifications?: string[]
          rating?: number
          specialisation?: string | null
          sport?: Database["public"]["Enums"]["sport"] | null
          status?: Database["public"]["Enums"]["coach_status"]
          team_order?: number | null
          updated_at?: string
        }
        Update: {
          achievements?: string[]
          assigned_school_id?: string
          bio?: string | null
          created_at?: string
          end_date?: string | null
          experience_years?: number | null
          full_name?: string | null
          headline?: string | null
          id?: string
          joining_date?: string | null
          name?: string
          phone?: string
          photo_url?: string | null
          qualification?: string | null
          qualifications?: string[]
          rating?: number
          specialisation?: string | null
          sport?: Database["public"]["Enums"]["sport"] | null
          status?: Database["public"]["Enums"]["coach_status"]
          team_order?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaches_assigned_school_id_fkey"
            columns: ["assigned_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum: {
        Row: {
          class_id: string
          current_week: number
          last_delivered: string | null
          total_weeks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          current_week?: number
          last_delivered?: string | null
          total_weeks?: number
          updated_at?: string
        }
        Update: {
          class_id?: string
          current_week?: number
          last_delivered?: string | null
          total_weeks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: true
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          condition: Database["public"]["Enums"]["equipment_condition"]
          created_at: string
          date_issued: string
          id: string
          item_name: string
          qty: number
          school_id: string
          status: Database["public"]["Enums"]["equipment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condition?: Database["public"]["Enums"]["equipment_condition"]
          created_at?: string
          date_issued?: string
          id?: string
          item_name: string
          qty?: number
          school_id: string
          status?: Database["public"]["Enums"]["equipment_status"]
          updated_at?: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["equipment_condition"]
          created_at?: string
          date_issued?: string
          id?: string
          item_name?: string
          qty?: number
          school_id?: string
          status?: Database["public"]["Enums"]["equipment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      fitness_assessments: {
        Row: {
          age: number
          attendance_rate: number
          bmi: number
          class_name: string
          created_at: string
          curls: number
          date: string
          gender: Database["public"]["Enums"]["gender"]
          grade: number
          height_cm: number
          id: string
          push_ups: number
          school_id: string
          section: Database["public"]["Enums"]["fitness_section"]
          sessions_finished: number
          sessions_missed: number
          sessions_scheduled: number
          speed_50m_seconds: number
          stamina_600m_seconds: number
          student_id: string
          student_name: string
          toe_touch_cm: number
          updated_at: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          age: number
          attendance_rate: number
          bmi: number
          class_name: string
          created_at?: string
          curls: number
          date: string
          gender: Database["public"]["Enums"]["gender"]
          grade: number
          height_cm: number
          id?: string
          push_ups: number
          school_id: string
          section: Database["public"]["Enums"]["fitness_section"]
          sessions_finished?: number
          sessions_missed?: number
          sessions_scheduled?: number
          speed_50m_seconds: number
          stamina_600m_seconds: number
          student_id: string
          student_name: string
          toe_touch_cm: number
          updated_at?: string
          weight_kg: number
        }
        Update: {
          age?: number
          attendance_rate?: number
          bmi?: number
          class_name?: string
          created_at?: string
          curls?: number
          date?: string
          gender?: Database["public"]["Enums"]["gender"]
          grade?: number
          height_cm?: number
          id?: string
          push_ups?: number
          school_id?: string
          section?: Database["public"]["Enums"]["fitness_section"]
          sessions_finished?: number
          sessions_missed?: number
          sessions_scheduled?: number
          speed_50m_seconds?: number
          stamina_600m_seconds?: number
          student_id?: string
          student_name?: string
          toe_touch_cm?: number
          updated_at?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "fitness_assessments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      house_results: {
        Row: {
          category: string
          created_at: string
          division: string
          event_date: string | null
          fourth_place: string | null
          id: string
          remarks: string | null
          runner_up: string | null
          runner_up_score: string | null
          school_id: string
          sheet_row: number | null
          sport: string
          third_place: string | null
          updated_at: string
          winner: string | null
          winner_score: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          division?: string
          event_date?: string | null
          fourth_place?: string | null
          id?: string
          remarks?: string | null
          runner_up?: string | null
          runner_up_score?: string | null
          school_id: string
          sheet_row?: number | null
          sport: string
          third_place?: string | null
          updated_at?: string
          winner?: string | null
          winner_score?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          division?: string
          event_date?: string | null
          fourth_place?: string | null
          id?: string
          remarks?: string | null
          runner_up?: string | null
          runner_up_score?: string | null
          school_id?: string
          sheet_row?: number | null
          sport?: string
          third_place?: string | null
          updated_at?: string
          winner?: string | null
          winner_score?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "house_results_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_sessions: {
        Row: {
          activity: string | null
          additional_sessions: string | null
          actual_date: string | null
          assistant_coach_id: string | null
          block: number
          coach_id: string | null
          code: string
          created_at: string
          curriculum_code: string | null
          date: string
          end_time: string | null
          grade: number | null
          group_label: string
          id: string
          lesson: string | null
          period: number | null
          reason: string | null
          remarks: string | null
          reported_at: string | null
          school_id: string
          slot_id: string | null
          sport: Database["public"]["Enums"]["sport"] | null
          start_time: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          students_present: number | null
          teaching_week: number
          updated_at: string
          week_in_block: number
        }
        ComputedFields: never
        Insert: {
          activity?: string | null
          additional_sessions?: string | null
          actual_date?: string | null
          assistant_coach_id?: string | null
          block: number
          coach_id?: string | null
          code: string
          created_at?: string
          curriculum_code?: string | null
          date: string
          end_time?: string | null
          grade?: number | null
          group_label: string
          id?: string
          lesson?: string | null
          period?: number | null
          reason?: string | null
          remarks?: string | null
          reported_at?: string | null
          school_id: string
          slot_id?: string | null
          sport?: Database["public"]["Enums"]["sport"] | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          students_present?: number | null
          teaching_week: number
          updated_at?: string
          week_in_block: number
        }
        Update: {
          activity?: string | null
          additional_sessions?: string | null
          actual_date?: string | null
          assistant_coach_id?: string | null
          block?: number
          coach_id?: string | null
          code?: string
          created_at?: string
          curriculum_code?: string | null
          date?: string
          end_time?: string | null
          grade?: number | null
          group_label?: string
          id?: string
          lesson?: string | null
          period?: number | null
          reason?: string | null
          remarks?: string | null
          reported_at?: string | null
          school_id?: string
          slot_id?: string | null
          sport?: Database["public"]["Enums"]["sport"] | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          students_present?: number | null
          teaching_week?: number
          updated_at?: string
          week_in_block?: number
        }
        Relationships: [
          {
            foreignKeyName: "pet_sessions_assistant_coach_id_fkey"
            columns: ["assistant_coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_sessions_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_sessions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_sessions_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "timetable_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          coach_id: string | null
          created_at: string
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["role"]
          school_id: string | null
        }
        ComputedFields: never
        Insert: {
          coach_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          role: Database["public"]["Enums"]["role"]
          school_id?: string | null
        }
        Update: {
          coach_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["role"]
          school_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_events: {
        Row: {
          category: string
          classes: string | null
          created_at: string
          end_date: string | null
          event_date: string
          gender: string | null
          house_points: NonNullable<Json>
          id: string
          name: string
          notes: string | null
          participants: number | null
          result: string | null
          runner_up: string | null
          school_id: string
          sport: string | null
          updated_at: string
          venue: string | null
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          classes?: string | null
          created_at?: string
          end_date?: string | null
          event_date: string
          gender?: string | null
          house_points?: NonNullable<Json>
          id?: string
          name: string
          notes?: string | null
          participants?: number | null
          result?: string | null
          runner_up?: string | null
          school_id: string
          sport?: string | null
          updated_at?: string
          venue?: string | null
          winner?: string | null
        }
        Update: {
          category?: string
          classes?: string | null
          created_at?: string
          end_date?: string | null
          event_date?: string
          gender?: string | null
          house_points?: NonNullable<Json>
          id?: string
          name?: string
          notes?: string | null
          participants?: number | null
          result?: string | null
          runner_up?: string | null
          school_id?: string
          sport?: string | null
          updated_at?: string
          venue?: string | null
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          address: string
          contact_person: string
          created_at: string
          houses: string[]
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          contact_person: string
          created_at?: string
          houses?: string[]
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          address?: string
          contact_person?: string
          created_at?: string
          houses?: string[]
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          class_id: string
          coach_id: string
          created_at: string
          curriculum_week: number
          date: string
          id: string
          start_time: string | null
          status: Database["public"]["Enums"]["session_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          coach_id: string
          created_at?: string
          curriculum_week?: number
          date: string
          id?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
        }
        Update: {
          class_id?: string
          coach_id?: string
          created_at?: string
          curriculum_week?: number
          date?: string
          id?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
        ]
      }
      sheet_pull_state: {
        Row: {
          changed_at: string | null
          id: number
          pulled_at: string | null
          result: Json | null
          sheet_hash: string | null
          snapshot: Json | null
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string | null
          id?: number
          pulled_at?: string | null
          result?: Json | null
          sheet_hash?: string | null
          snapshot?: Json | null
          started_at?: string | null
        }
        Update: {
          changed_at?: string | null
          id?: number
          pulled_at?: string | null
          result?: Json | null
          sheet_hash?: string | null
          snapshot?: Json | null
          started_at?: string | null
        }
        Relationships: []
      }
      students: {
        Row: {
          active: boolean
          admission_no: string
          class_id: string | null
          created_at: string
          date_of_birth: string | null
          full_name: string
          gender: Database["public"]["Enums"]["gender"] | null
          id: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          admission_no: string
          class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          gender?: Database["public"]["Enums"]["gender"] | null
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          admission_no?: string
          class_id?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          gender?: Database["public"]["Enums"]["gender"] | null
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_school_id_fkey"
            columns: ["class_id", "school_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_slots: {
        Row: {
          coach_id: string | null
          created_at: string
          end_time: string
          grade: number | null
          group_label: string
          id: string
          period: number
          school_id: string
          start_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          coach_id?: string | null
          created_at?: string
          end_time: string
          grade?: number | null
          group_label: string
          id?: string
          period: number
          school_id: string
          start_time: string
          updated_at?: string
          weekday: number
        }
        Update: {
          coach_id?: string | null
          created_at?: string
          end_time?: string
          grade?: number | null
          group_label?: string
          id?: string
          period?: number
          school_id?: string
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "timetable_slots_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_slots_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      cancellation_rows: {
        Row: {
          cancelled_by: Database["public"]["Enums"]["cancelled_by"] | null
          class_name: string | null
          date: string | null
          id: string | null
          reason: string | null
          rescheduled_date: string | null
          school_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      current_coach_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["role"]
      }
      current_school_id: { Args: Record<PropertyKey, never>; Returns: string }
      request_access: {
        Args: { p_email: string; p_full_name: string; p_school_name: string }
        Returns: undefined
      }
      sheet_pull_claim: {
        Args: { gap_seconds: number }
        Returns: {
          changed_at: string | null
          id: number
          pulled_at: string | null
          result: Json | null
          sheet_hash: string | null
          snapshot: Json | null
          started_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "sheet_pull_state"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sheet_sync_target: {
        Args: Record<PropertyKey, never>
        Returns: {
          secret: string
          url: string
        }[]
      }
    }
    Enums: {
      cancelled_by: "School" | "KLUTCH"
      coach_status: "Active" | "Inactive"
      delivery_status:
        | "Not reported"
        | "Done"
        | "Not Done"
        | "Cancelled"
        | "Postponed"
        | "Holiday"
      equipment_condition: "Good" | "Fair" | "Damaged"
      equipment_status: "Active" | "Replace"
      fitness_section: "A" | "B" | "C"
      gender: "Female" | "Male"
      role: "admin" | "coach" | "school"
      session_status: "Done" | "Pending" | "Cancelled"
      sport: "Football" | "Basketball" | "Tennis" | "Volleyball" | "Badminton" | "Supervised Free Play"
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
      cancelled_by: ["School", "KLUTCH"],
      coach_status: ["Active", "Inactive"],
      delivery_status: [
        "Not reported",
        "Done",
        "Not Done",
        "Cancelled",
        "Postponed",
        "Holiday",
      ],
      equipment_condition: ["Good", "Fair", "Damaged"],
      equipment_status: ["Active", "Replace"],
      fitness_section: ["A", "B", "C"],
      gender: ["Female", "Male"],
      role: ["admin", "coach", "school"],
      session_status: ["Done", "Pending", "Cancelled"],
      sport: ["Football", "Basketball", "Tennis", "Volleyball", "Badminton", "Supervised Free Play"],
    },
  },
} as const
