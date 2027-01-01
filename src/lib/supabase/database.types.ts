export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      account_deletion_request: {
        Row: {
          closed_at: string | null;
          created_at: string;
          email_sent: boolean;
          id: number;
          source: string;
          status: string;
          ticket: string | null;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          created_at?: string;
          email_sent?: boolean;
          id?: never;
          source: string;
          status?: string;
          ticket?: never;
        };
        Update: {
          closed_at?: string | null;
          created_at?: string;
          email_sent?: boolean;
          id?: never;
          source?: string;
          status?: string;
          ticket?: never;
        };
        Relationships: [];
      };
      activity: {
        Row: {
          business_id: string;
          created_at: string;
          gender: string;
          id: string;
          plural: string;
          singular: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          gender: string;
          id?: string;
          plural: string;
          singular: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          gender?: string;
          id?: string;
          plural?: string;
          singular?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'activity_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      app_setting: {
        Row: {
          int_value: number;
          key: string;
        };
        ComputedFields: never;
        Insert: {
          int_value: number;
          key: string;
        };
        Update: {
          int_value?: number;
          key?: string;
        };
        Relationships: [];
      };
      availability_exception: {
        Row: {
          business_id: string;
          created_at: string;
          day: string;
          end_time: string | null;
          id: string;
          kind: string;
          start_time: string | null;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          day: string;
          end_time?: string | null;
          id?: string;
          kind: string;
          start_time?: string | null;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          day?: string;
          end_time?: string | null;
          id?: string;
          kind?: string;
          start_time?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'availability_exception_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      availability_window: {
        Row: {
          business_id: string;
          created_at: string;
          end_time: string;
          id: string;
          start_time: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          end_time: string;
          id?: string;
          start_time: string;
          weekday: number;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          end_time?: string;
          id?: string;
          start_time?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'availability_window_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      booking: {
        Row: {
          business_id: string;
          cancelled_at: string | null;
          companion_name: string | null;
          created_at: string;
          id: string;
          payment_request_id: string | null;
          reminded_for: string | null;
          seats: number;
          session_id: string;
          status: Database['public']['Enums']['booking_status'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          cancelled_at?: string | null;
          companion_name?: string | null;
          created_at?: string;
          id?: string;
          payment_request_id?: string | null;
          reminded_for?: string | null;
          seats?: number;
          session_id: string;
          status?: Database['public']['Enums']['booking_status'];
          user_id: string;
        };
        Update: {
          business_id?: string;
          cancelled_at?: string | null;
          companion_name?: string | null;
          created_at?: string;
          id?: string;
          payment_request_id?: string | null;
          reminded_for?: string | null;
          seats?: number;
          session_id?: string;
          status?: Database['public']['Enums']['booking_status'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'booking_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_business_id_user_id_fkey';
            columns: ['business_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'membership';
            referencedColumns: ['business_id', 'user_id'];
          },
          {
            foreignKeyName: 'booking_payment_request_id_fkey';
            columns: ['payment_request_id'];
            isOneToOne: false;
            referencedRelation: 'payment_request';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_session_id_business_id_fkey';
            columns: ['session_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'class_session';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      business: {
        Row: {
          address: string | null;
          bookable_gender: string;
          bookable_plural: string;
          bookable_singular: string;
          booker_gender: string;
          booker_plural: string;
          booker_singular: string;
          booking_mode: string;
          cancellation_enabled: boolean;
          cancellation_hours: number;
          contact_phone: string | null;
          created_at: string;
          default_capacity: number;
          description: string | null;
          id: string;
          latitude: number | null;
          listed_in_explore: boolean;
          logo_path: string | null;
          longitude: number | null;
          name: string;
          owner_id: string;
          paused_at: string | null;
          prep_minutes: number;
          requires_validation: boolean;
          slug: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          bookable_gender?: string;
          bookable_plural?: string;
          bookable_singular?: string;
          booker_gender?: string;
          booker_plural?: string;
          booker_singular?: string;
          booking_mode?: string;
          cancellation_enabled?: boolean;
          cancellation_hours?: number;
          contact_phone?: string | null;
          created_at?: string;
          default_capacity?: number;
          description?: string | null;
          id?: string;
          latitude?: number | null;
          listed_in_explore?: boolean;
          logo_path?: string | null;
          longitude?: number | null;
          name: string;
          owner_id: string;
          paused_at?: string | null;
          prep_minutes?: number;
          requires_validation?: boolean;
          slug: string;
          timezone?: string;
        };
        Update: {
          address?: string | null;
          bookable_gender?: string;
          bookable_plural?: string;
          bookable_singular?: string;
          booker_gender?: string;
          booker_plural?: string;
          booker_singular?: string;
          booking_mode?: string;
          cancellation_enabled?: boolean;
          cancellation_hours?: number;
          contact_phone?: string | null;
          created_at?: string;
          default_capacity?: number;
          description?: string | null;
          id?: string;
          latitude?: number | null;
          listed_in_explore?: boolean;
          logo_path?: string | null;
          longitude?: number | null;
          name?: string;
          owner_id?: string;
          paused_at?: string | null;
          prep_minutes?: number;
          requires_validation?: boolean;
          slug?: string;
          timezone?: string;
        };
        Relationships: [];
      };
      business_client_stats: {
        Row: {
          active_clients: number;
          business_id: string;
          refreshed_at: string;
        };
        ComputedFields: never;
        Insert: {
          active_clients: number;
          business_id: string;
          refreshed_at?: string;
        };
        Update: {
          active_clients?: number;
          business_id?: string;
          refreshed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'business_client_stats_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: true;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      business_tag: {
        Row: {
          business_id: string;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'business_tag_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      class_session: {
        Row: {
          activity_id: string;
          business_id: string;
          capacity: number;
          closed_by_mode: boolean;
          closed_period_id: string | null;
          created_at: string;
          ends_at: string;
          id: string;
          instructor_id: string;
          original_starts_at: string | null;
          rescheduled_at: string | null;
          starts_at: string;
          status: Database['public']['Enums']['session_status'];
          template_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          business_id: string;
          capacity: number;
          closed_by_mode?: boolean;
          closed_period_id?: string | null;
          created_at?: string;
          ends_at: string;
          id?: string;
          instructor_id: string;
          original_starts_at?: string | null;
          rescheduled_at?: string | null;
          starts_at: string;
          status?: Database['public']['Enums']['session_status'];
          template_id?: string | null;
          title: string;
        };
        Update: {
          activity_id?: string;
          business_id?: string;
          capacity?: number;
          closed_by_mode?: boolean;
          closed_period_id?: string | null;
          created_at?: string;
          ends_at?: string;
          id?: string;
          instructor_id?: string;
          original_starts_at?: string | null;
          rescheduled_at?: string | null;
          starts_at?: string;
          status?: Database['public']['Enums']['session_status'];
          template_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'class_session_activity_fk';
            columns: ['activity_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'activity';
            referencedColumns: ['id', 'business_id'];
          },
          {
            foreignKeyName: 'class_session_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_session_closed_period_id_fkey';
            columns: ['closed_period_id'];
            isOneToOne: false;
            referencedRelation: 'closed_period';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_session_instructor_id_business_id_fkey';
            columns: ['instructor_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'instructor';
            referencedColumns: ['id', 'business_id'];
          },
          {
            foreignKeyName: 'class_session_template_id_business_id_fkey';
            columns: ['template_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'class_template';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      class_session_change: {
        Row: {
          business_id: string;
          changed_by: string;
          created_at: string;
          id: string;
          new_capacity: number;
          new_ends_at: string;
          new_starts_at: string;
          previous_capacity: number;
          previous_ends_at: string;
          previous_starts_at: string;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          changed_by: string;
          created_at?: string;
          id?: string;
          new_capacity: number;
          new_ends_at: string;
          new_starts_at: string;
          previous_capacity: number;
          previous_ends_at: string;
          previous_starts_at: string;
          session_id: string;
        };
        Update: {
          business_id?: string;
          changed_by?: string;
          created_at?: string;
          id?: string;
          new_capacity?: number;
          new_ends_at?: string;
          new_starts_at?: string;
          previous_capacity?: number;
          previous_ends_at?: string;
          previous_starts_at?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'class_session_change_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_session_change_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'class_session';
            referencedColumns: ['id'];
          },
        ];
      };
      class_session_skip: {
        Row: {
          business_id: string;
          created_at: string;
          day: string;
          template_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          day: string;
          template_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          day?: string;
          template_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'class_session_skip_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_session_skip_template_id_business_id_fkey';
            columns: ['template_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'class_template';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      class_template: {
        Row: {
          active: boolean;
          activity_id: string;
          business_id: string;
          capacity: number | null;
          created_at: string;
          duration_minutes: number;
          id: string;
          instructor_id: string;
          start_time: string;
          title: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          activity_id: string;
          business_id: string;
          capacity?: number | null;
          created_at?: string;
          duration_minutes: number;
          id?: string;
          instructor_id: string;
          start_time: string;
          title: string;
          weekday: number;
        };
        Update: {
          active?: boolean;
          activity_id?: string;
          business_id?: string;
          capacity?: number | null;
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          instructor_id?: string;
          start_time?: string;
          title?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'class_template_activity_fk';
            columns: ['activity_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'activity';
            referencedColumns: ['id', 'business_id'];
          },
          {
            foreignKeyName: 'class_template_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'class_template_instructor_id_business_id_fkey';
            columns: ['instructor_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'instructor';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      closed_period: {
        Row: {
          business_id: string;
          created_at: string;
          from_day: string;
          id: string;
          reason: string | null;
          to_day: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          from_day: string;
          id?: string;
          reason?: string | null;
          to_day: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          from_day?: string;
          id?: string;
          reason?: string | null;
          to_day?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'closed_period_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      credit_ledger: {
        Row: {
          booking_id: string | null;
          business_id: string;
          created_at: string;
          created_by: string | null;
          delta: number;
          id: string;
          note: string | null;
          pack_id: string | null;
          reason: Database['public']['Enums']['ledger_reason'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          business_id: string;
          created_at?: string;
          created_by?: string | null;
          delta: number;
          id?: string;
          note?: string | null;
          pack_id?: string | null;
          reason: Database['public']['Enums']['ledger_reason'];
          user_id: string;
        };
        Update: {
          booking_id?: string | null;
          business_id?: string;
          created_at?: string;
          created_by?: string | null;
          delta?: number;
          id?: string;
          note?: string | null;
          pack_id?: string | null;
          reason?: Database['public']['Enums']['ledger_reason'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'credit_ledger_booking_id_business_id_fkey';
            columns: ['booking_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'booking';
            referencedColumns: ['id', 'business_id'];
          },
          {
            foreignKeyName: 'credit_ledger_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'credit_ledger_business_id_user_id_fkey';
            columns: ['business_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'membership';
            referencedColumns: ['business_id', 'user_id'];
          },
          {
            foreignKeyName: 'credit_ledger_pack_id_business_id_fkey';
            columns: ['pack_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'credit_pack';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      credit_pack: {
        Row: {
          business_id: string;
          created_at: string;
          created_by: string;
          expires_at: string;
          id: string;
          people_per_class: number;
          quantity: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          created_by: string;
          expires_at: string;
          id?: string;
          people_per_class?: number;
          quantity: number;
          user_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          created_by?: string;
          expires_at?: string;
          id?: string;
          people_per_class?: number;
          quantity?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'credit_pack_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'credit_pack_business_id_user_id_fkey';
            columns: ['business_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'membership';
            referencedColumns: ['business_id', 'user_id'];
          },
        ];
      };
      feedback: {
        Row: {
          contact_ok: boolean;
          context: NonNullable<Json>;
          created_at: string;
          id: string;
          kind: string;
          message: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          contact_ok?: boolean;
          context?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          kind: string;
          message: string;
          user_id: string;
        };
        Update: {
          contact_ok?: boolean;
          context?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          kind?: string;
          message?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      instructor: {
        Row: {
          business_id: string;
          created_at: string;
          display_name: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          display_name: string;
          id?: string;
          user_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          display_name?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'instructor_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_acceptance: {
        Row: {
          accepted_at: string;
          kind: string;
          user_id: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string;
          kind: string;
          user_id: string;
          version: string;
        };
        Update: {
          accepted_at?: string;
          kind?: string;
          user_id?: string;
          version?: string;
        };
        Relationships: [];
      };
      legal_current_version: {
        Row: {
          kind: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          version: string;
        };
        Update: {
          kind?: string;
          version?: string;
        };
        Relationships: [];
      };
      membership: {
        Row: {
          business_id: string;
          created_at: string;
          full_name: string;
          id: string;
          status: Database['public']['Enums']['membership_status'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          full_name: string;
          id?: string;
          status?: Database['public']['Enums']['membership_status'];
          user_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          full_name?: string;
          id?: string;
          status?: Database['public']['Enums']['membership_status'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'membership_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      notification: {
        Row: {
          booking_id: string | null;
          business_id: string;
          created_at: string;
          data: NonNullable<Json>;
          id: string;
          kind: Database['public']['Enums']['notification_kind'];
          push_sent_at: string | null;
          read_at: string | null;
          session_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          business_id: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          kind: Database['public']['Enums']['notification_kind'];
          push_sent_at?: string | null;
          read_at?: string | null;
          session_id?: string | null;
          user_id: string;
        };
        Update: {
          booking_id?: string | null;
          business_id?: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          kind?: Database['public']['Enums']['notification_kind'];
          push_sent_at?: string | null;
          read_at?: string | null;
          session_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'booking';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notification_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notification_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'class_session';
            referencedColumns: ['id'];
          },
        ];
      };
      payment: {
        Row: {
          amount_ars: number;
          annual_discount_ars: number;
          business_id: string;
          created_at: string;
          currency: string;
          id: string;
          list_price_ars: number;
          mp_payment_id: string | null;
          mp_preapproval_id: string | null;
          paid_at: string | null;
          promo_code: string | null;
          promo_discount_ars: number;
          retain_until: string;
          status: Database['public']['Enums']['payment_status'];
        };
        ComputedFields: never;
        Insert: {
          amount_ars: number;
          annual_discount_ars?: number;
          business_id: string;
          created_at?: string;
          currency?: string;
          id?: string;
          list_price_ars: number;
          mp_payment_id?: string | null;
          mp_preapproval_id?: string | null;
          paid_at?: string | null;
          promo_code?: string | null;
          promo_discount_ars?: number;
          retain_until: string;
          status?: Database['public']['Enums']['payment_status'];
        };
        Update: {
          amount_ars?: number;
          annual_discount_ars?: number;
          business_id?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          list_price_ars?: number;
          mp_payment_id?: string | null;
          mp_preapproval_id?: string | null;
          paid_at?: string | null;
          promo_code?: string | null;
          promo_discount_ars?: number;
          retain_until?: string;
          status?: Database['public']['Enums']['payment_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'payment_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_event: {
        Row: {
          amount_ars: number | null;
          business_id: string;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['payment_event_kind'];
          payment_id: string | null;
          payment_request_id: string | null;
          reason: string | null;
          status_from: string | null;
          status_to: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_ars?: number | null;
          business_id: string;
          created_at?: string;
          id?: string;
          kind: Database['public']['Enums']['payment_event_kind'];
          payment_id?: string | null;
          payment_request_id?: string | null;
          reason?: string | null;
          status_from?: string | null;
          status_to?: string | null;
        };
        Update: {
          amount_ars?: number | null;
          business_id?: string;
          created_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['payment_event_kind'];
          payment_id?: string | null;
          payment_request_id?: string | null;
          reason?: string | null;
          status_from?: string | null;
          status_to?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_event_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payment_event_payment_id_fkey';
            columns: ['payment_id'];
            isOneToOne: false;
            referencedRelation: 'payment';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payment_event_payment_request_id_fkey';
            columns: ['payment_request_id'];
            isOneToOne: false;
            referencedRelation: 'payment_request';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_info: {
        Row: {
          business_id: string;
          holder_name: string;
          instructions: string | null;
          payment_key: string;
          updated_at: string;
          whatsapp: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          holder_name: string;
          instructions?: string | null;
          payment_key: string;
          updated_at?: string;
          whatsapp: string;
        };
        Update: {
          business_id?: string;
          holder_name?: string;
          instructions?: string | null;
          payment_key?: string;
          updated_at?: string;
          whatsapp?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_info_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: true;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_request: {
        Row: {
          business_id: string;
          created_at: string;
          id: string;
          lines: NonNullable<Json>;
          purchase_only: boolean;
          resolved_at: string | null;
          status: Database['public']['Enums']['payment_request_status'];
          total_ars: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          created_at?: string;
          id?: string;
          lines: NonNullable<Json>;
          purchase_only?: boolean;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['payment_request_status'];
          total_ars: number;
          user_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          id?: string;
          lines?: NonNullable<Json>;
          purchase_only?: boolean;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['payment_request_status'];
          total_ars?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_request_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      plan: {
        Row: {
          code: string;
          configurable_cancellation: boolean;
          created_at: string;
          featured: boolean;
          id: string;
          limit_is_hard: boolean;
          max_active_members: number | null;
          max_packs: number | null;
          name: string;
          price_ars: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          configurable_cancellation?: boolean;
          created_at?: string;
          featured?: boolean;
          id?: string;
          limit_is_hard?: boolean;
          max_active_members?: number | null;
          max_packs?: number | null;
          name: string;
          price_ars: number;
        };
        Update: {
          code?: string;
          configurable_cancellation?: boolean;
          created_at?: string;
          featured?: boolean;
          id?: string;
          limit_is_hard?: boolean;
          max_active_members?: number | null;
          max_packs?: number | null;
          name?: string;
          price_ars?: number;
        };
        Relationships: [];
      };
      price_option: {
        Row: {
          active: boolean;
          business_id: string;
          conditions: string | null;
          created_at: string;
          id: string;
          is_special: boolean | null;
          kind: Database['public']['Enums']['price_kind'];
          name: string;
          people_per_class: number;
          position: number;
          price_ars: number;
          quantity: number;
          validity_days: number | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          business_id: string;
          conditions?: string | null;
          created_at?: string;
          id?: string;
          is_special?: never;
          kind: Database['public']['Enums']['price_kind'];
          name: string;
          people_per_class?: number;
          position?: number;
          price_ars: number;
          quantity: number;
          validity_days?: number | null;
        };
        Update: {
          active?: boolean;
          business_id?: string;
          conditions?: string | null;
          created_at?: string;
          id?: string;
          is_special?: never;
          kind?: Database['public']['Enums']['price_kind'];
          name?: string;
          people_per_class?: number;
          position?: number;
          price_ars?: number;
          quantity?: number;
          validity_days?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'price_option_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      price_option_version: {
        Row: {
          active: boolean;
          business_id: string;
          conditions: string | null;
          id: string;
          kind: Database['public']['Enums']['price_kind'];
          name: string | null;
          option_id: string;
          people_per_class: number;
          price_ars: number;
          quantity: number;
          valid_from: string;
          valid_to: string | null;
          validity_days: number | null;
        };
        ComputedFields: never;
        Insert: {
          active: boolean;
          business_id: string;
          conditions?: string | null;
          id?: string;
          kind: Database['public']['Enums']['price_kind'];
          name?: string | null;
          option_id: string;
          people_per_class: number;
          price_ars: number;
          quantity: number;
          valid_from?: string;
          valid_to?: string | null;
          validity_days?: number | null;
        };
        Update: {
          active?: boolean;
          business_id?: string;
          conditions?: string | null;
          id?: string;
          kind?: Database['public']['Enums']['price_kind'];
          name?: string | null;
          option_id?: string;
          people_per_class?: number;
          price_ars?: number;
          quantity?: number;
          valid_from?: string;
          valid_to?: string | null;
          validity_days?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'price_option_version_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'price_option_version_option_id_fkey';
            columns: ['option_id'];
            isOneToOne: false;
            referencedRelation: 'price_option';
            referencedColumns: ['id'];
          },
        ];
      };
      profile: {
        Row: {
          anonymized_at: string | null;
          avatar_path: string | null;
          created_at: string;
          deactivated_at: string | null;
          full_name: string;
          phone: string | null;
          staff_phone: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          anonymized_at?: string | null;
          avatar_path?: string | null;
          created_at?: string;
          deactivated_at?: string | null;
          full_name: string;
          phone?: string | null;
          staff_phone?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          anonymized_at?: string | null;
          avatar_path?: string | null;
          created_at?: string;
          deactivated_at?: string | null;
          full_name?: string;
          phone?: string | null;
          staff_phone?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_config: {
        Row: {
          drain_url: string;
          singleton: boolean;
        };
        ComputedFields: never;
        Insert: {
          drain_url: string;
          singleton?: boolean;
        };
        Update: {
          drain_url?: string;
          singleton?: boolean;
        };
        Relationships: [];
      };
      push_subscription: {
        Row: {
          auth: string | null;
          channel: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth?: string | null;
          channel?: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string | null;
          channel?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      service: {
        Row: {
          active: boolean;
          business_id: string;
          created_at: string;
          duration_minutes: number;
          id: string;
          name: string;
          position: number;
          price_ars: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          business_id: string;
          created_at?: string;
          duration_minutes: number;
          id?: string;
          name: string;
          position?: number;
          price_ars: number;
        };
        Update: {
          active?: boolean;
          business_id?: string;
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          name?: string;
          position?: number;
          price_ars?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'service_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
        ];
      };
      service_appointment: {
        Row: {
          blocked_until: string;
          business_id: string;
          created_at: string;
          ends_at: string;
          id: string;
          service_id: string;
          starts_at: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_until: string;
          business_id: string;
          created_at?: string;
          ends_at: string;
          id?: string;
          service_id: string;
          starts_at: string;
          status?: string;
          user_id: string;
        };
        Update: {
          blocked_until?: string;
          business_id?: string;
          created_at?: string;
          ends_at?: string;
          id?: string;
          service_id?: string;
          starts_at?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'service_appointment_service_id_business_id_fkey';
            columns: ['service_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'service';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      staff_notification: {
        Row: {
          booking_id: string | null;
          business_id: string;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['staff_notification_kind'];
          read_at: string | null;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          business_id: string;
          created_at?: string;
          id?: string;
          kind: Database['public']['Enums']['staff_notification_kind'];
          read_at?: string | null;
          session_id: string;
          user_id: string;
        };
        Update: {
          booking_id?: string | null;
          business_id?: string;
          created_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['staff_notification_kind'];
          read_at?: string | null;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'staff_notification_booking_id_business_id_fkey';
            columns: ['booking_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'booking';
            referencedColumns: ['id', 'business_id'];
          },
          {
            foreignKeyName: 'staff_notification_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'staff_notification_session_id_business_id_fkey';
            columns: ['session_id', 'business_id'];
            isOneToOne: false;
            referencedRelation: 'class_session';
            referencedColumns: ['id', 'business_id'];
          },
        ];
      };
      subscription: {
        Row: {
          business_id: string;
          id: string;
          plan_id: string;
          started_at: string;
          status: Database['public']['Enums']['subscription_status'];
          trial_ends_at: string | null;
          trial_started_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          business_id: string;
          id?: string;
          plan_id: string;
          started_at?: string;
          status?: Database['public']['Enums']['subscription_status'];
          trial_ends_at?: string | null;
          trial_started_at?: string | null;
        };
        Update: {
          business_id?: string;
          id?: string;
          plan_id?: string;
          started_at?: string;
          status?: Database['public']['Enums']['subscription_status'];
          trial_ends_at?: string | null;
          trial_started_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'subscription_business_id_fkey';
            columns: ['business_id'];
            isOneToOne: false;
            referencedRelation: 'business';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'subscription_plan_id_fkey';
            columns: ['plan_id'];
            isOneToOne: false;
            referencedRelation: 'plan';
            referencedColumns: ['id'];
          },
        ];
      };
      vocabulary_option: {
        Row: {
          gender: string;
          id: string;
          kind: string;
          plural: string;
          position: number;
          singular: string;
        };
        ComputedFields: never;
        Insert: {
          gender: string;
          id?: string;
          kind: string;
          plural: string;
          position?: number;
          singular: string;
        };
        Update: {
          gender?: string;
          id?: string;
          kind?: string;
          plural?: string;
          position?: number;
          singular?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accepts_new_clients: { Args: { p_business_id: string }; Returns: boolean };
      add_over_capacity: {
        Args: { p_charge?: boolean; p_session_id: string; p_user_id: string };
        Returns: string;
      };
      adjust_credits: {
        Args: {
          p_business_id: string;
          p_days?: number;
          p_delta: number;
          p_note: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      anonymize_user: { Args: { p_user_id: string }; Returns: number };
      app_setting_int: { Args: { p_default: number; p_key: string }; Returns: number };
      approve_pending_booking: {
        Args: { p_booking_id: string; p_days?: number; p_people?: number; p_quantity: number };
        Returns: undefined;
      };
      assert_closable_range: {
        Args: { p_business_id: string; p_from: string; p_to: string };
        Returns: undefined;
      };
      assert_staff: { Args: { p_business_id: string }; Returns: string };
      book_session: {
        Args: { p_companion?: string; p_seats?: number; p_session_id: string };
        Returns: {
          booking_id: string;
          status: Database['public']['Enums']['booking_status'];
        }[];
      };
      booking_undo_minutes: { Args: Record<PropertyKey, never>; Returns: number };
      business_booking_ready: { Args: { p_business_id: string }; Returns: boolean };
      business_exhibited: { Args: { p_business_id: string }; Returns: boolean };
      business_featured: { Args: { p_business_id: string }; Returns: boolean };
      business_windows_on: {
        Args: { p_business_id: string; p_day: string };
        Returns: {
          end_time: string;
          start_time: string;
        }[];
      };
      cancel_booking: { Args: { p_booking_id: string }; Returns: undefined };
      cancel_class_session: { Args: { p_session_id: string }; Returns: number };
      cancel_future_bookings: {
        Args: { p_business_id?: string; p_note: string; p_user_id: string };
        Returns: number;
      };
      cancel_session_core: {
        Args: { p_period_id?: string; p_session_id: string; p_uid: string };
        Returns: number;
      };
      claim_push_batch: {
        Args: { p_limit?: number };
        Returns: {
          actor_name: string;
          auth: string;
          business_name: string;
          channel: string;
          data: Json;
          endpoint: string;
          item_id: string;
          kind: string;
          p256dh: string;
          session_starts_at: string;
          session_title: string;
        }[];
      };
      close_days: {
        Args: { p_business_id: string; p_from: string; p_reason?: string; p_to: string };
        Returns: {
          bookings: number;
          period_id: string;
          sessions: number;
        }[];
      };
      confirm_payment_request: { Args: { p_request_id: string }; Returns: undefined };
      count_active_clients: { Args: { p_business_id: string }; Returns: number };
      create_business: {
        Args: {
          p_address?: string;
          p_booking_mode?: string;
          p_cancellation_enabled?: boolean;
          p_contact_phone?: string;
          p_description?: string;
          p_latitude?: number;
          p_longitude?: number;
          p_name: string;
          p_slug: string;
        };
        Returns: string;
      };
      create_credit_purchase: { Args: { p_option_id: string; p_slug: string }; Returns: string };
      create_notification: {
        Args: {
          p_booking_id: string;
          p_business_id: string;
          p_data?: Json;
          p_kind: Database['public']['Enums']['notification_kind'];
          p_session_id: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      create_payment_request: {
        Args: { p_lines?: Json; p_session_ids: string[] };
        Returns: {
          confirmed_count: number;
          pending_count: number;
          request_id: string;
        }[];
      };
      deactivate_my_account: { Args: Record<PropertyKey, never>; Returns: number };
      default_activity_id: { Args: { p_business_id: string }; Returns: string };
      delete_class_session: { Args: { p_session_id: string }; Returns: undefined };
      delete_closed_period: { Args: { p_period_id: string }; Returns: number };
      delete_price_option: { Args: { p_option_id: string }; Returns: undefined };
      delete_push_subscriptions: { Args: { p_endpoints: string[] }; Returns: number };
      dev_expire_premium_trial: { Args: { p_business_id: string }; Returns: undefined };
      effective_plan: {
        Args: { p_business_id: string };
        Returns: {
          code: string;
          configurable_cancellation: boolean;
          created_at: string;
          featured: boolean;
          id: string;
          limit_is_hard: boolean;
          max_active_members: number | null;
          max_packs: number | null;
          name: string;
          price_ars: number;
        };
        SetofOptions: {
          from: '*';
          to: 'plan';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ensure_class_sessions: { Args: { p_business_id: string }; Returns: number };
      ensure_student_membership: { Args: { p_business_id: string }; Returns: undefined };
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json };
      generate_class_sessions: {
        Args: { p_business_id: string; p_weeks?: number };
        Returns: number;
      };
      get_business_booking_mode_by_slug: { Args: { p_slug: string }; Returns: string };
      get_business_vocabulary: {
        Args: { p_business_id: string };
        Returns: {
          gender: string;
          id: string;
          kind: string;
          plural: string;
          singular: string;
        }[];
      };
      get_business_vocabulary_by_slug: {
        Args: { p_slug: string };
        Returns: {
          gender: string;
          id: string;
          kind: string;
          plural: string;
          singular: string;
        }[];
      };
      get_checkout_payment_info: {
        Args: { p_slug: string };
        Returns: {
          holder_name: string;
          instructions: string;
          payment_key: string;
          whatsapp: string;
        }[];
      };
      get_featured_slugs: { Args: { p_slugs: string[] }; Returns: string[] };
      get_my_bookings: {
        Args: { p_slug: string };
        Returns: {
          booking_id: string;
          business_address: string;
          business_name: string;
          cancel_deadline: string;
          companion_name: string;
          ends_at: string;
          instructor_avatar_path: string;
          instructor_name: string;
          max_seats: number;
          seats: number;
          session_cancelled: boolean;
          session_id: string;
          starts_at: string;
          status: Database['public']['Enums']['booking_status'];
          title: string;
          undo_deadline: string;
        }[];
      };
      get_my_businesses: {
        Args: Record<PropertyKey, never>;
        Returns: {
          address: string;
          business_id: string;
          credits: number;
          has_prices: boolean;
          latitude: number;
          logo_path: string;
          longitude: number;
          name: string;
          next_expiry: string;
          slug: string;
          tags: string[];
          upcoming_bookings: number;
        }[];
      };
      get_my_credit_history: {
        Args: { p_limit?: number; p_slug: string };
        Returns: {
          created_at: string;
          delta: number;
          entry_id: string;
          note: string;
          reason: Database['public']['Enums']['ledger_reason'];
          session_starts_at: string;
          session_title: string;
        }[];
      };
      get_my_credits: { Args: { p_slug: string }; Returns: number };
      get_my_notifications: {
        Args: { p_limit?: number };
        Returns: {
          actor_name: string;
          booking_id: string;
          business_id: string;
          business_name: string;
          created_at: string;
          data: Json;
          id: string;
          kind: Database['public']['Enums']['notification_kind'];
          read_at: string;
          session_id: string;
          session_starts_at: string;
          session_title: string;
        }[];
      };
      get_my_payment_requests: {
        Args: { p_slug: string };
        Returns: {
          holder_name: string;
          instructions: string;
          lines: Json;
          payment_key: string;
          request_id: string;
          sessions: Json;
          student_name: string;
          total_ars: number;
          whatsapp: string;
        }[];
      };
      get_or_create_activity: {
        Args: { p_business_id: string; p_gender: string; p_plural: string; p_singular: string };
        Returns: string;
      };
      get_payment_info: {
        Args: { p_business_id: string };
        Returns: {
          holder_name: string;
          instructions: string;
          payment_key: string;
          whatsapp: string;
        }[];
      };
      get_pending_payment_requests: {
        Args: { p_business_id: string };
        Returns: {
          avatar_path: string;
          bookings: Json;
          full_name: string;
          lines: Json;
          request_id: string;
          requested_at: string;
          total_ars: number;
          user_id: string;
        }[];
      };
      get_pending_requests: {
        Args: { p_business_id: string };
        Returns: {
          avatar_path: string;
          booking_id: string;
          full_name: string;
          requested_at: string;
          session_id: string;
          session_title: string;
          starts_at: string;
          user_id: string;
        }[];
      };
      get_plan_status: {
        Args: { p_business_id: string };
        Returns: {
          accepting_clients: boolean;
          active_clients: number;
          active_packs: number;
          dev_tools: boolean;
          enabled: boolean;
          exhibited: boolean;
          featured: boolean;
          max_active_members: number;
          max_packs: number;
          plan_code: string;
          plan_name: string;
          price_ars: number;
          state: string;
          trial_available: boolean;
          trial_ends_at: string;
          warning_days: number;
        }[];
      };
      get_public_accepting_clients: { Args: { p_slug: string }; Returns: boolean };
      get_public_business: {
        Args: { p_slug: string };
        Returns: {
          address: string;
          bookings_open: boolean;
          contact_phone: string;
          description: string;
          is_paused: boolean;
          is_staff: boolean;
          latitude: number;
          logo_path: string;
          longitude: number;
          name: string;
          tags: string[];
        }[];
      };
      get_public_prices: {
        Args: { p_slug: string };
        Returns: {
          conditions: string;
          id: string;
          is_special: boolean;
          kind: Database['public']['Enums']['price_kind'];
          name: string;
          people_per_class: number;
          price_ars: number;
          quantity: number;
          validity_days: number;
        }[];
      };
      get_public_schedule: {
        Args: { p_slug: string };
        Returns: {
          booked_by_me: boolean;
          cancelled: boolean;
          capacity: number;
          ends_at: string;
          instructor_avatar_path: string;
          instructor_name: string;
          my_booking_status: Database['public']['Enums']['booking_status'];
          session_id: string;
          spots_left: number;
          starts_at: string;
          title: string;
        }[];
      };
      get_service_free_starts: {
        Args: { p_day: string; p_service_id: string };
        Returns: {
          ends_at: string;
          starts_at: string;
        }[];
      };
      get_session_history: {
        Args: { p_business_id: string };
        Returns: {
          attended: number;
          booked: number;
          cancelled: boolean;
          no_show: number;
          session_id: string;
          starts_at: string;
          title: string;
        }[];
      };
      get_session_roster: {
        Args: { p_session_id: string };
        Returns: {
          avatar_path: string;
          booking_id: string;
          companion_name: string;
          credits: number;
          full_name: string;
          seats: number;
          status: Database['public']['Enums']['booking_status'];
          user_id: string;
        }[];
      };
      get_sessions_attendees: {
        Args: { p_business_id: string; p_session_ids: string[] };
        Returns: {
          avatar_path: string;
          companion_name: string;
          full_name: string;
          seats: number;
          session_id: string;
          status: Database['public']['Enums']['booking_status'];
          user_id: string;
        }[];
      };
      get_sold_price_option_ids: { Args: { p_business_id: string }; Returns: string[] };
      get_student_contact: {
        Args: { p_business_id: string; p_user_id: string };
        Returns: {
          contact_email: string;
          phone: string;
        }[];
      };
      get_student_credit_expiries: {
        Args: { p_business_id: string; p_user_id: string };
        Returns: {
          credits: number;
          expires_on: string;
        }[];
      };
      get_students_overview: {
        Args: { p_business_id: string };
        Returns: {
          avatar_path: string;
          credits: number;
          full_name: string;
          next_expiry: string;
          status: Database['public']['Enums']['membership_status'];
          user_id: string;
        }[];
      };
      get_unread_notification_count: { Args: Record<PropertyKey, never>; Returns: number };
      grant_pack: {
        Args: {
          p_business_id: string;
          p_by: string;
          p_days: number;
          p_note: string;
          p_people?: number;
          p_quantity: number;
          p_reason: Database['public']['Enums']['ledger_reason'];
          p_user_id: string;
        };
        Returns: string;
      };
      has_active_business: { Args: { p_user_id: string }; Returns: boolean };
      is_business_member: { Args: { p_business_id: string }; Returns: boolean };
      is_business_staff: { Args: { p_business_id: string }; Returns: boolean };
      is_feature_enabled: { Args: { p_feature: string }; Returns: boolean };
      is_logo_folder_staff: { Args: { p_object_name: string }; Returns: boolean };
      is_reserved_slug: { Args: { p_slug: string }; Returns: boolean };
      is_session_instructor: { Args: { p_session_id: string }; Returns: boolean };
      is_slug_available: { Args: { p_slug: string }; Returns: boolean };
      is_valid_vocab_word: { Args: { p_word: string }; Returns: boolean };
      join_business: { Args: { p_slug: string }; Returns: string };
      leave_business: { Args: { p_slug: string }; Returns: undefined };
      list_business_tags: {
        Args: Record<PropertyKey, never>;
        Returns: {
          businesses: number;
          name: string;
        }[];
      };
      list_public_businesses: {
        Args: { p_limit?: number; p_offset?: number; p_query?: string; p_tag?: string };
        Returns: {
          address: string;
          description: string;
          latitude: number;
          logo_path: string;
          longitude: number;
          name: string;
          slug: string;
          upcoming_classes: number;
        }[];
      };
      mark_all_notifications_read: { Args: Record<PropertyKey, never>; Returns: undefined };
      mark_attendance: { Args: { p_attended: boolean; p_booking_id: string }; Returns: undefined };
      mark_notification_read: { Args: { p_notification_id: string }; Returns: undefined };
      my_role: { Args: Record<PropertyKey, never>; Returns: string };
      next_usable_pack: {
        Args: { p_business_id: string; p_people?: number; p_user_id: string };
        Returns: string;
      };
      normalize_tag: { Args: { p_name: string }; Returns: string };
      notify_expiring_credit_packs: { Args: Record<PropertyKey, never>; Returns: number };
      preview_booking_mode_change: {
        Args: { p_business_id: string; p_mode: string };
        Returns: {
          closing_sessions: number;
          kept_bookings: number;
          kept_sessions: number;
          missing: string[];
          service_appointments: number;
        }[];
      };
      preview_close_days: {
        Args: { p_business_id: string; p_from: string; p_to: string };
        Returns: {
          bookings: number;
          sessions: number;
        }[];
      };
      price_option_is_sold: { Args: { p_id: string }; Returns: boolean };
      purge_old_notifications: { Args: Record<PropertyKey, never>; Returns: number };
      push_has_pending: { Args: Record<PropertyKey, never>; Returns: boolean };
      push_notification_window: { Args: Record<PropertyKey, never>; Returns: string };
      push_reminder_lead: { Args: Record<PropertyKey, never>; Returns: string };
      push_tick: { Args: Record<PropertyKey, never>; Returns: undefined };
      reactivate_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      refresh_active_client_counts: { Args: Record<PropertyKey, never>; Returns: number };
      reject_payment_request: { Args: { p_request_id: string }; Returns: undefined };
      reject_pending_booking: { Args: { p_booking_id: string }; Returns: undefined };
      release_stale_pending_bookings: { Args: Record<PropertyKey, never>; Returns: number };
      reorder_price_options: {
        Args: { p_business_id: string; p_ids: string[] };
        Returns: undefined;
      };
      replace_weekday_windows: {
        Args: { p_business_id: string; p_ends: string[]; p_starts: string[]; p_weekday: number };
        Returns: undefined;
      };
      request_push_drain: { Args: Record<PropertyKey, never>; Returns: undefined };
      reschedule_class_session: {
        Args: {
          p_capacity: number;
          p_duration_minutes: number;
          p_session_id: string;
          p_starts_at: string;
        };
        Returns: undefined;
      };
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string };
        Returns: undefined;
      };
      search_key: { Args: { p_text: string }; Returns: string };
      set_booking_mode: {
        Args: { p_business_id: string; p_mode: string };
        Returns: {
          closed_sessions: number;
          reopened_sessions: number;
          skipped_sessions: number;
        }[];
      };
      set_booking_seats: {
        Args: { p_booking_id: string; p_companion?: string; p_seats: number };
        Returns: undefined;
      };
      set_business_bookable_word: {
        Args: { p_business_id: string; p_gender: string; p_plural: string; p_singular: string };
        Returns: undefined;
      };
      set_business_paused: { Args: { p_business_id: string; p_paused: boolean }; Returns: number };
      start_premium_trial: { Args: { p_business_id: string; p_consent: boolean }; Returns: string };
      student_can_book: { Args: { p_business_id: string; p_user_id: string }; Returns: boolean };
      validate_booking: { Args: { p_booking_id: string }; Returns: undefined };
    };
    Enums: {
      booking_status: 'pending' | 'confirmed' | 'cancelled' | 'attended' | 'no_show';
      ledger_reason:
        | 'pack_load'
        | 'booking'
        | 'cancel_refund'
        | 'late_cancel'
        | 'manual_adjustment'
        | 'expiration';
      membership_status: 'active' | 'blocked';
      notification_kind:
        | 'booking_confirmed'
        | 'payment_rejected'
        | 'booking_released'
        | 'booking_cancelled'
        | 'class_cancelled'
        | 'class_rescheduled'
        | 'new_request'
        | 'student_cancelled'
        | 'credits_expiring'
        | 'credits_granted'
        | 'new_student'
        | 'class_full';
      payment_event_kind: 'created' | 'status_changed' | 'refund' | 'chargeback';
      payment_request_status: 'pending' | 'confirmed' | 'rejected';
      payment_status:
        'pending' | 'approved' | 'rejected' | 'refunded' | 'partially_refunded' | 'charged_back';
      price_kind: 'single' | 'pack';
      session_status: 'scheduled' | 'cancelled';
      staff_notification_kind: 'pending_booking';
      subscription_status: 'active' | 'cancelled';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      booking_status: ['pending', 'confirmed', 'cancelled', 'attended', 'no_show'],
      ledger_reason: [
        'pack_load',
        'booking',
        'cancel_refund',
        'late_cancel',
        'manual_adjustment',
        'expiration',
      ],
      membership_status: ['active', 'blocked'],
      notification_kind: [
        'booking_confirmed',
        'payment_rejected',
        'booking_released',
        'booking_cancelled',
        'class_cancelled',
        'class_rescheduled',
        'new_request',
        'student_cancelled',
        'credits_expiring',
        'credits_granted',
        'new_student',
        'class_full',
      ],
      payment_event_kind: ['created', 'status_changed', 'refund', 'chargeback'],
      payment_request_status: ['pending', 'confirmed', 'rejected'],
      payment_status: [
        'pending',
        'approved',
        'rejected',
        'refunded',
        'partially_refunded',
        'charged_back',
      ],
      price_kind: ['single', 'pack'],
      session_status: ['scheduled', 'cancelled'],
      staff_notification_kind: ['pending_booking'],
      subscription_status: ['active', 'cancelled'],
    },
  },
} as const;
