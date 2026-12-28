export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      activities: {
        Row: {
          avg_hr: number | null;
          calories: number | null;
          created_at: string;
          description: string | null;
          distance_km: number | null;
          duration_sec: number;
          elevation_m: number | null;
          ended_at: string;
          external_id: string | null;
          id: string;
          matches: number | null;
          max_hr: number | null;
          neighborhood: string;
          photos: string[];
          record_label: string | null;
          sets: number | null;
          source: Database['public']['Enums']['activity_source'];
          sport: Database['public']['Enums']['sport_id'];
          started_at: string;
          stations: number | null;
          steps: number | null;
          title: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
          volume_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          avg_hr?: number | null;
          calories?: number | null;
          created_at?: string;
          description?: string | null;
          distance_km?: number | null;
          duration_sec: number;
          elevation_m?: number | null;
          ended_at: string;
          external_id?: string | null;
          id?: string;
          matches?: number | null;
          max_hr?: number | null;
          neighborhood?: string;
          photos?: string[];
          record_label?: string | null;
          sets?: number | null;
          source?: Database['public']['Enums']['activity_source'];
          sport: Database['public']['Enums']['sport_id'];
          started_at: string;
          stations?: number | null;
          steps?: number | null;
          title: string;
          user_id: string;
          visibility?: Database['public']['Enums']['visibility'];
          volume_kg?: number | null;
        };
        Update: {
          avg_hr?: number | null;
          calories?: number | null;
          created_at?: string;
          description?: string | null;
          distance_km?: number | null;
          duration_sec?: number;
          elevation_m?: number | null;
          ended_at?: string;
          external_id?: string | null;
          id?: string;
          matches?: number | null;
          max_hr?: number | null;
          neighborhood?: string;
          photos?: string[];
          record_label?: string | null;
          sets?: number | null;
          source?: Database['public']['Enums']['activity_source'];
          sport?: Database['public']['Enums']['sport_id'];
          started_at?: string;
          stations?: number | null;
          steps?: number | null;
          title?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
          volume_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      activity_routes: {
        Row: {
          activity_id: string;
          is_shared: boolean;
          points: NonNullable<Json>;
          shared_points: Json | null;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          is_shared?: boolean;
          points: NonNullable<Json>;
          shared_points?: Json | null;
        };
        Update: {
          activity_id?: string;
          is_shared?: boolean;
          points?: NonNullable<Json>;
          shared_points?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activity_routes_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: true;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: number;
          target: string | null;
          target_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          target?: string | null;
          target_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          target?: string | null;
          target_id?: string | null;
        };
        Relationships: [];
      };
      blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      challenge_participants: {
        Row: {
          challenge_id: string;
          completed_at: string | null;
          joined_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          challenge_id: string;
          completed_at?: string | null;
          joined_at?: string;
          user_id: string;
        };
        Update: {
          challenge_id?: string;
          completed_at?: string | null;
          joined_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'challenge_participants_challenge_id_fkey';
            columns: ['challenge_id'];
            isOneToOne: false;
            referencedRelation: 'challenges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenge_participants_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      challenges: {
        Row: {
          community_goal: number;
          community_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          ends_at: string;
          goal: number;
          id: string;
          sport: Database['public']['Enums']['sport_id'];
          starts_at: string;
          title: string;
          unit: Database['public']['Enums']['challenge_unit'];
        };
        ComputedFields: never;
        Insert: {
          community_goal: number;
          community_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          ends_at: string;
          goal: number;
          id?: string;
          sport: Database['public']['Enums']['sport_id'];
          starts_at: string;
          title: string;
          unit: Database['public']['Enums']['challenge_unit'];
        };
        Update: {
          community_goal?: number;
          community_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          ends_at?: string;
          goal?: number;
          id?: string;
          sport?: Database['public']['Enums']['sport_id'];
          starts_at?: string;
          title?: string;
          unit?: Database['public']['Enums']['challenge_unit'];
        };
        Relationships: [
          {
            foreignKeyName: 'challenges_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: false;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenges_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      coach_changes: {
        Row: {
          applied_at: string;
          before: NonNullable<Json>;
          message_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          applied_at?: string;
          before: NonNullable<Json>;
          message_id: string;
          user_id: string;
        };
        Update: {
          applied_at?: string;
          before?: NonNullable<Json>;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'coach_changes_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: true;
            referencedRelation: 'coach_messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_changes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      coach_messages: {
        Row: {
          basis: string | null;
          change: Json | null;
          changed_at: string;
          created_at: string;
          id: string;
          is_mine: boolean;
          source: string | null;
          state: string | null;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          basis?: string | null;
          change?: Json | null;
          changed_at?: string;
          created_at?: string;
          id?: string;
          is_mine: boolean;
          source?: string | null;
          state?: string | null;
          text: string;
          user_id: string;
        };
        Update: {
          basis?: string | null;
          change?: Json | null;
          changed_at?: string;
          created_at?: string;
          id?: string;
          is_mine?: boolean;
          source?: string | null;
          state?: string | null;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'coach_messages_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      comment_likes: {
        Row: {
          comment_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id: string;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comment_likes_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comment_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      comments: {
        Row: {
          author_id: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          likes_count: number;
          post_id: string;
          reply_to_id: string | null;
          state: Database['public']['Enums']['content_state'];
          text: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          likes_count?: number;
          post_id: string;
          reply_to_id?: string | null;
          state?: Database['public']['Enums']['content_state'];
          text: string;
        };
        Update: {
          author_id?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          likes_count?: number;
          post_id?: string;
          reply_to_id?: string | null;
          state?: Database['public']['Enums']['content_state'];
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comments_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
        ];
      };
      communities: {
        Row: {
          city: Database['public']['Enums']['city_id'];
          cover: Json | null;
          created_at: string;
          description: string;
          founder_id: string | null;
          id: string;
          is_private: boolean;
          kind: string;
          member_count: number;
          name: string;
          neighborhood: string;
          rules: string[];
          search: string | null;
          sports: Database['public']['Enums']['sport_id'][];
          state: Database['public']['Enums']['content_state'];
        };
        ComputedFields: never;
        Insert: {
          city: Database['public']['Enums']['city_id'];
          cover?: Json | null;
          created_at?: string;
          description: string;
          founder_id?: string | null;
          id?: string;
          is_private?: boolean;
          kind: string;
          member_count?: number;
          name: string;
          neighborhood: string;
          rules?: string[];
          search?: never;
          sports: Database['public']['Enums']['sport_id'][];
          state?: Database['public']['Enums']['content_state'];
        };
        Update: {
          city?: Database['public']['Enums']['city_id'];
          cover?: Json | null;
          created_at?: string;
          description?: string;
          founder_id?: string | null;
          id?: string;
          is_private?: boolean;
          kind?: string;
          member_count?: number;
          name?: string;
          neighborhood?: string;
          rules?: string[];
          search?: never;
          sports?: Database['public']['Enums']['sport_id'][];
          state?: Database['public']['Enums']['content_state'];
        };
        Relationships: [
          {
            foreignKeyName: 'communities_founder_id_fkey';
            columns: ['founder_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      community_members: {
        Row: {
          community_id: string;
          joined_at: string;
          role: Database['public']['Enums']['member_role'];
          state: Database['public']['Enums']['member_state'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          community_id: string;
          joined_at?: string;
          role?: Database['public']['Enums']['member_role'];
          state?: Database['public']['Enums']['member_state'];
          user_id: string;
        };
        Update: {
          community_id?: string;
          joined_at?: string;
          role?: Database['public']['Enums']['member_role'];
          state?: Database['public']['Enums']['member_state'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'community_members_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: false;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'community_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      community_rank_snapshots: {
        Row: {
          community_id: string;
          points: number;
          position: number;
          week: string;
        };
        ComputedFields: never;
        Insert: {
          community_id: string;
          points: number;
          position: number;
          week: string;
        };
        Update: {
          community_id?: string;
          points?: number;
          position?: number;
          week?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'community_rank_snapshots_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: false;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
        ];
      };
      connections: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          high_id: string;
          low_id: string;
          requested_by: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          high_id: string;
          low_id: string;
          requested_by: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          high_id?: string;
          low_id?: string;
          requested_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'connections_high_id_fkey';
            columns: ['high_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'connections_low_id_fkey';
            columns: ['low_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'connections_requested_by_fkey';
            columns: ['requested_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      consents: {
        Row: {
          granted_at: string;
          id: string;
          kind: string;
          revoked_at: string | null;
          user_id: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          id?: string;
          kind: string;
          revoked_at?: string | null;
          user_id: string;
          version: string;
        };
        Update: {
          granted_at?: string;
          id?: string;
          kind?: string;
          revoked_at?: string | null;
          user_id?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'consents_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_points: {
        Row: {
          checkins: number;
          day: string;
          seconds: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          checkins?: number;
          day: string;
          seconds?: number;
          user_id: string;
        };
        Update: {
          checkins?: number;
          day?: string;
          seconds?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_points_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      entitlements: {
        Row: {
          cancel_at_period_end: boolean;
          current_period_end: string | null;
          external_id: string;
          id: string;
          is_active: boolean;
          on_hold: boolean;
          plan: string | null;
          provider: string;
          seen_at: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          external_id: string;
          id?: string;
          is_active?: boolean;
          on_hold?: boolean;
          plan?: string | null;
          provider: string;
          seen_at?: string;
          status: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          external_id?: string;
          id?: string;
          is_active?: boolean;
          on_hold?: boolean;
          plan?: string | null;
          provider?: string;
          seen_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'entitlements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_checkins: {
        Row: {
          created_at: string;
          event_id: string;
          location_ok: boolean | null;
          method: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          location_ok?: boolean | null;
          method: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          location_ok?: boolean | null;
          method?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_checkins_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_checkins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_lots: {
        Row: {
          event_id: string;
          id: string;
          name: string;
          position: number;
          price_cents: number;
          quantity: number;
          taken: number;
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          id?: string;
          name: string;
          position?: number;
          price_cents: number;
          quantity: number;
          taken?: number;
        };
        Update: {
          event_id?: string;
          id?: string;
          name?: string;
          position?: number;
          price_cents?: number;
          quantity?: number;
          taken?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'event_lots_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      event_orders: {
        Row: {
          attempts: number;
          created_at: string;
          event_ended_at: string | null;
          event_id: string | null;
          event_name: string;
          fee_cents: number;
          holds_seat: boolean;
          id: string;
          lot_id: string | null;
          paid_at: string | null;
          price_cents: number;
          refund_reason: string | null;
          refund_wanted_at: string | null;
          reserved_until: string;
          seller_account: string | null;
          state: Database['public']['Enums']['order_state'];
          stripe_charge_id: string | null;
          stripe_payment_intent_id: string | null;
          stripe_session_id: string | null;
          stripe_transfer_id: string | null;
          transfer_claimed_at: string | null;
          tried_at: string | null;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          event_ended_at?: string | null;
          event_id?: string | null;
          event_name?: string;
          fee_cents: number;
          holds_seat?: boolean;
          id?: string;
          lot_id?: string | null;
          paid_at?: string | null;
          price_cents: number;
          refund_reason?: string | null;
          refund_wanted_at?: string | null;
          reserved_until: string;
          seller_account?: string | null;
          state?: Database['public']['Enums']['order_state'];
          stripe_charge_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_session_id?: string | null;
          stripe_transfer_id?: string | null;
          transfer_claimed_at?: string | null;
          tried_at?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          event_ended_at?: string | null;
          event_id?: string | null;
          event_name?: string;
          fee_cents?: number;
          holds_seat?: boolean;
          id?: string;
          lot_id?: string | null;
          paid_at?: string | null;
          price_cents?: number;
          refund_reason?: string | null;
          refund_wanted_at?: string | null;
          reserved_until?: string;
          seller_account?: string | null;
          state?: Database['public']['Enums']['order_state'];
          stripe_charge_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_session_id?: string | null;
          stripe_transfer_id?: string | null;
          transfer_claimed_at?: string | null;
          tried_at?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'event_orders_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_orders_lot_id_fkey';
            columns: ['lot_id'];
            isOneToOne: false;
            referencedRelation: 'event_lots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_orders_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_rsvps: {
        Row: {
          created_at: string;
          event_id: string;
          lot_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          lot_id?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          lot_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_rsvps_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_rsvps_lot_id_fkey';
            columns: ['lot_id'];
            isOneToOne: false;
            referencedRelation: 'event_lots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_rsvps_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          cancelled_at: string | null;
          capacity: number;
          checkin_radius_m: number;
          city: Database['public']['Enums']['city_id'];
          community_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          distance: string | null;
          elevation_m: number | null;
          ends_at: string;
          featured: boolean;
          going_count: number;
          id: string;
          kit: string[];
          lat: number | null;
          level: Database['public']['Enums']['level'] | null;
          lng: number | null;
          name: string;
          neighborhood: string;
          rules: string[];
          search: string | null;
          sport: Database['public']['Enums']['sport_id'];
          starts_at: string;
          state: Database['public']['Enums']['content_state'];
          uphill: boolean | null;
          venue: string;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          capacity: number;
          checkin_radius_m?: number;
          city: Database['public']['Enums']['city_id'];
          community_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          distance?: string | null;
          elevation_m?: number | null;
          ends_at: string;
          featured?: boolean;
          going_count?: number;
          id?: string;
          kit?: string[];
          lat?: number | null;
          level?: Database['public']['Enums']['level'] | null;
          lng?: number | null;
          name: string;
          neighborhood: string;
          rules?: string[];
          search?: never;
          sport: Database['public']['Enums']['sport_id'];
          starts_at: string;
          state?: Database['public']['Enums']['content_state'];
          uphill?: boolean | null;
          venue: string;
        };
        Update: {
          cancelled_at?: string | null;
          capacity?: number;
          checkin_radius_m?: number;
          city?: Database['public']['Enums']['city_id'];
          community_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          distance?: string | null;
          elevation_m?: number | null;
          ends_at?: string;
          featured?: boolean;
          going_count?: number;
          id?: string;
          kit?: string[];
          lat?: number | null;
          level?: Database['public']['Enums']['level'] | null;
          lng?: number | null;
          name?: string;
          neighborhood?: string;
          rules?: string[];
          search?: never;
          sport?: Database['public']['Enums']['sport_id'];
          starts_at?: string;
          state?: Database['public']['Enums']['content_state'];
          uphill?: boolean | null;
          venue?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'events_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: false;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      follows: {
        Row: {
          created_at: string;
          followed_id: string;
          follower_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          followed_id: string;
          follower_id: string;
        };
        Update: {
          created_at?: string;
          followed_id?: string;
          follower_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'follows_followed_id_fkey';
            columns: ['followed_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'follows_follower_id_fkey';
            columns: ['follower_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      hidden_posts: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'hidden_posts_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'hidden_posts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      message_reactions: {
        Row: {
          message_id: string;
          reaction: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          message_id: string;
          reaction: string;
          user_id: string;
        };
        Update: {
          message_id?: string;
          reaction?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'message_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'messages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'message_reactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          attachment_id: string | null;
          attachment_kind: string | null;
          author_id: string;
          created_at: string;
          id: string;
          state: Database['public']['Enums']['content_state'];
          text: string;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          attachment_id?: string | null;
          attachment_kind?: string | null;
          author_id: string;
          created_at?: string;
          id?: string;
          state?: Database['public']['Enums']['content_state'];
          text?: string;
          thread_id: string;
        };
        Update: {
          attachment_id?: string | null;
          attachment_kind?: string | null;
          author_id?: string;
          created_at?: string;
          id?: string;
          state?: Database['public']['Enums']['content_state'];
          text?: string;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'threads';
            referencedColumns: ['id'];
          },
        ];
      };
      moderation_actions: {
        Row: {
          action: string;
          appeal: string | null;
          appeal_accepted: boolean | null;
          appeal_answer: string | null;
          appeal_answered_at: string | null;
          appealed_at: string | null;
          created_at: string;
          id: string;
          moderator_id: string | null;
          note: string | null;
          subject_id: string | null;
          target: Database['public']['Enums']['report_target'];
          target_id: string;
          until: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          appeal?: string | null;
          appeal_accepted?: boolean | null;
          appeal_answer?: string | null;
          appeal_answered_at?: string | null;
          appealed_at?: string | null;
          created_at?: string;
          id?: string;
          moderator_id?: string | null;
          note?: string | null;
          subject_id?: string | null;
          target: Database['public']['Enums']['report_target'];
          target_id: string;
          until?: string | null;
        };
        Update: {
          action?: string;
          appeal?: string | null;
          appeal_accepted?: boolean | null;
          appeal_answer?: string | null;
          appeal_answered_at?: string | null;
          appealed_at?: string | null;
          created_at?: string;
          id?: string;
          moderator_id?: string | null;
          note?: string | null;
          subject_id?: string | null;
          target?: Database['public']['Enums']['report_target'];
          target_id?: string;
          until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'moderation_actions_moderator_id_fkey';
            columns: ['moderator_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'moderation_actions_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      mutes: {
        Row: {
          created_at: string;
          muted_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          muted_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          muted_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mutes_muted_id_fkey';
            columns: ['muted_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mutes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      news: {
        Row: {
          created_by: string | null;
          id: string;
          is_published: boolean;
          minutes: number;
          published_at: string;
          section: string;
          source: string;
          sport: Database['public']['Enums']['sport_id'];
          summary: string;
          title: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_by?: string | null;
          id?: string;
          is_published?: boolean;
          minutes: number;
          published_at: string;
          section: string;
          source: string;
          sport: Database['public']['Enums']['sport_id'];
          summary: string;
          title: string;
          url: string;
        };
        Update: {
          created_by?: string | null;
          id?: string;
          is_published?: boolean;
          minutes?: number;
          published_at?: string;
          section?: string;
          source?: string;
          sport?: Database['public']['Enums']['sport_id'];
          summary?: string;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'news_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          actor_id: string | null;
          actor_ids: string[];
          created_at: string;
          group_key: string;
          href: string;
          id: string;
          kind: Database['public']['Enums']['notification_kind'];
          read_at: string | null;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          actor_ids?: string[];
          created_at?: string;
          group_key: string;
          href: string;
          id?: string;
          kind: Database['public']['Enums']['notification_kind'];
          read_at?: string | null;
          text: string;
          user_id: string;
        };
        Update: {
          actor_id?: string | null;
          actor_ids?: string[];
          created_at?: string;
          group_key?: string;
          href?: string;
          id?: string;
          kind?: Database['public']['Enums']['notification_kind'];
          read_at?: string | null;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_events: {
        Row: {
          error: string | null;
          id: string;
          processed_at: string | null;
          provider: string;
          received_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          error?: string | null;
          id: string;
          processed_at?: string | null;
          provider: string;
          received_at?: string;
          type: string;
        };
        Update: {
          error?: string | null;
          id?: string;
          processed_at?: string | null;
          provider?: string;
          received_at?: string;
          type?: string;
        };
        Relationships: [];
      };
      paywall_claims: {
        Row: {
          created_at: string;
          trigger: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          trigger: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          trigger?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'paywall_claims_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      personal_records: {
        Row: {
          activity_id: string | null;
          date: string;
          id: string;
          kind: string;
          label: string;
          sport: Database['public']['Enums']['sport_id'];
          user_id: string;
          value: number;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string | null;
          date: string;
          id?: string;
          kind: string;
          label: string;
          sport: Database['public']['Enums']['sport_id'];
          user_id: string;
          value: number;
          verified?: boolean;
        };
        Update: {
          activity_id?: string | null;
          date?: string;
          id?: string;
          kind?: string;
          label?: string;
          sport?: Database['public']['Enums']['sport_id'];
          user_id?: string;
          value?: number;
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'personal_records_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'personal_records_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      plan_days: {
        Row: {
          day: string;
          has_workout: boolean;
          is_changed: boolean;
          is_done: boolean;
          locked: boolean;
          updated_at: string;
          user_id: string;
          workout: Json | null;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          has_workout?: boolean;
          is_changed?: boolean;
          is_done?: boolean;
          locked?: boolean;
          updated_at?: string;
          user_id: string;
          workout?: Json | null;
        };
        Update: {
          day?: string;
          has_workout?: boolean;
          is_changed?: boolean;
          is_done?: boolean;
          locked?: boolean;
          updated_at?: string;
          user_id?: string;
          workout?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'plan_days_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_kudos: {
        Row: {
          created_at: string;
          post_id: string;
          reaction: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          reaction?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          reaction?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_kudos_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_kudos_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      posts: {
        Row: {
          activity_id: string | null;
          author_id: string;
          challenge_id: string | null;
          comment_count: number;
          community_id: string | null;
          created_at: string;
          edited_at: string | null;
          event_id: string | null;
          id: string;
          images: string[];
          kudos_count: number;
          news_id: string | null;
          points: number | null;
          search: string | null;
          sport: Database['public']['Enums']['sport_id'] | null;
          state: Database['public']['Enums']['content_state'];
          text: string | null;
          title: string | null;
          type: Database['public']['Enums']['post_type'];
          visibility: Database['public']['Enums']['visibility'];
          with_ids: string[];
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string | null;
          author_id: string;
          challenge_id?: string | null;
          comment_count?: number;
          community_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          event_id?: string | null;
          id?: string;
          images?: string[];
          kudos_count?: number;
          news_id?: string | null;
          points?: number | null;
          search?: never;
          sport?: Database['public']['Enums']['sport_id'] | null;
          state?: Database['public']['Enums']['content_state'];
          text?: string | null;
          title?: string | null;
          type: Database['public']['Enums']['post_type'];
          visibility?: Database['public']['Enums']['visibility'];
          with_ids?: string[];
        };
        Update: {
          activity_id?: string | null;
          author_id?: string;
          challenge_id?: string | null;
          comment_count?: number;
          community_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          event_id?: string | null;
          id?: string;
          images?: string[];
          kudos_count?: number;
          news_id?: string | null;
          points?: number | null;
          search?: never;
          sport?: Database['public']['Enums']['sport_id'] | null;
          state?: Database['public']['Enums']['content_state'];
          text?: string | null;
          title?: string | null;
          type?: Database['public']['Enums']['post_type'];
          visibility?: Database['public']['Enums']['visibility'];
          with_ids?: string[];
        };
        Relationships: [
          {
            foreignKeyName: 'posts_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_challenge_id_fkey';
            columns: ['challenge_id'];
            isOneToOne: false;
            referencedRelation: 'challenges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: false;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_news_id_fkey';
            columns: ['news_id'];
            isOneToOne: false;
            referencedRelation: 'news';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_private: {
        Row: {
          age_method: string | null;
          age_verified_at: string | null;
          birth_date: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          age_method?: string | null;
          age_verified_at?: string | null;
          birth_date?: string | null;
          id: string;
        };
        Update: {
          age_method?: string | null;
          age_verified_at?: string | null;
          birth_date?: string | null;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profile_private_id_fkey';
            columns: ['id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_visibility: {
        Row: {
          section: Database['public']['Enums']['profile_section'];
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          section: Database['public']['Enums']['profile_section'];
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        Update: {
          section?: Database['public']['Enums']['profile_section'];
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'profile_visibility_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          bio: string;
          city: Database['public']['Enums']['city_id'] | null;
          connections_count: number;
          cover: Json | null;
          created_at: string;
          followers_count: number;
          goal_date: string | null;
          goal_event_id: string | null;
          goal_kind: Database['public']['Enums']['goal_kind'] | null;
          headline: string;
          id: string;
          level: Database['public']['Enums']['level'] | null;
          links: string[];
          name: string;
          neighborhood: string | null;
          onboarded: boolean;
          photo: string | null;
          pinned: string[];
          schedule: NonNullable<Json>;
          search: string | null;
          sports: Database['public']['Enums']['sport_id'][];
          status: Database['public']['Enums']['account_status'];
          suspended_until: string | null;
          times: Database['public']['Enums']['training_time'][];
          updated_at: string;
          xp: number;
        };
        ComputedFields: never;
        Insert: {
          bio?: string;
          city?: Database['public']['Enums']['city_id'] | null;
          connections_count?: number;
          cover?: Json | null;
          created_at?: string;
          followers_count?: number;
          goal_date?: string | null;
          goal_event_id?: string | null;
          goal_kind?: Database['public']['Enums']['goal_kind'] | null;
          headline?: string;
          id: string;
          level?: Database['public']['Enums']['level'] | null;
          links?: string[];
          name: string;
          neighborhood?: string | null;
          onboarded?: boolean;
          photo?: string | null;
          pinned?: string[];
          schedule?: NonNullable<Json>;
          search?: never;
          sports?: Database['public']['Enums']['sport_id'][];
          status?: Database['public']['Enums']['account_status'];
          suspended_until?: string | null;
          times?: Database['public']['Enums']['training_time'][];
          updated_at?: string;
          xp?: number;
        };
        Update: {
          bio?: string;
          city?: Database['public']['Enums']['city_id'] | null;
          connections_count?: number;
          cover?: Json | null;
          created_at?: string;
          followers_count?: number;
          goal_date?: string | null;
          goal_event_id?: string | null;
          goal_kind?: Database['public']['Enums']['goal_kind'] | null;
          headline?: string;
          id?: string;
          level?: Database['public']['Enums']['level'] | null;
          links?: string[];
          name?: string;
          neighborhood?: string | null;
          onboarded?: boolean;
          photo?: string | null;
          pinned?: string[];
          schedule?: NonNullable<Json>;
          search?: never;
          sports?: Database['public']['Enums']['sport_id'][];
          status?: Database['public']['Enums']['account_status'];
          suspended_until?: string | null;
          times?: Database['public']['Enums']['training_time'][];
          updated_at?: string;
          xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_goal_event_id_fkey';
            columns: ['goal_event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
      push_tokens: {
        Row: {
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      rate_limits: {
        Row: {
          action: string;
          hits: number;
          user_id: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          hits?: number;
          user_id: string;
          window_start: string;
        };
        Update: {
          action?: string;
          hits?: number;
          user_id?: string;
          window_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rate_limits_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      recommendations: {
        Row: {
          author_id: string;
          created_at: string;
          id: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          created_at?: string;
          id?: string;
          text: string;
          user_id: string;
        };
        Update: {
          author_id?: string;
          created_at?: string;
          id?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recommendations_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recommendations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          reason: Database['public']['Enums']['report_reason'];
          reporter_id: string | null;
          resolved_at: string | null;
          snapshot: Json | null;
          state: string;
          subject_id: string | null;
          target: Database['public']['Enums']['report_target'];
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason: Database['public']['Enums']['report_reason'];
          reporter_id?: string | null;
          resolved_at?: string | null;
          snapshot?: Json | null;
          state?: string;
          subject_id?: string | null;
          target: Database['public']['Enums']['report_target'];
          target_id: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason?: Database['public']['Enums']['report_reason'];
          reporter_id?: string | null;
          resolved_at?: string | null;
          snapshot?: Json | null;
          state?: string;
          subject_id?: string | null;
          target?: Database['public']['Enums']['report_target'];
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      resume_items: {
        Row: {
          ends_at: string | null;
          id: string;
          kind: string;
          place: string | null;
          result_sec: number | null;
          starts_at: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ends_at?: string | null;
          id?: string;
          kind: string;
          place?: string | null;
          result_sec?: number | null;
          starts_at: string;
          title: string;
          user_id: string;
        };
        Update: {
          ends_at?: string | null;
          id?: string;
          kind?: string;
          place?: string | null;
          result_sec?: number | null;
          starts_at?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'resume_items_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      route_zones: {
        Row: {
          created_at: string;
          id: number;
          lat: number;
          lng: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          lat: number;
          lng: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          lat?: number;
          lng?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'route_zones_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      saved_events: {
        Row: {
          created_at: string;
          event_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'saved_events_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'saved_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      saved_posts: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'saved_posts_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'saved_posts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      search_history: {
        Row: {
          created_at: string;
          query: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          query: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          query?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'search_history_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      story_frames: {
        Row: {
          created_at: string;
          expires_at: string;
          gradient: string | null;
          id: string;
          photo: string | null;
          sport: Database['public']['Enums']['sport_id'];
          state: Database['public']['Enums']['content_state'];
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          gradient?: string | null;
          id?: string;
          photo?: string | null;
          sport: Database['public']['Enums']['sport_id'];
          state?: Database['public']['Enums']['content_state'];
          text?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          gradient?: string | null;
          id?: string;
          photo?: string | null;
          sport?: Database['public']['Enums']['sport_id'];
          state?: Database['public']['Enums']['content_state'];
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'story_frames_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      story_views: {
        Row: {
          created_at: string;
          frame_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          frame_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          frame_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'story_views_frame_id_fkey';
            columns: ['frame_id'];
            isOneToOne: false;
            referencedRelation: 'story_frames';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'story_views_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      thread_members: {
        Row: {
          joined_at: string;
          last_read_at: string;
          state: Database['public']['Enums']['member_state'];
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          last_read_at?: string;
          state?: Database['public']['Enums']['member_state'];
          thread_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          last_read_at?: string;
          state?: Database['public']['Enums']['member_state'];
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'thread_members_thread_id_fkey';
            columns: ['thread_id'];
            isOneToOne: false;
            referencedRelation: 'threads';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'thread_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      threads: {
        Row: {
          community_id: string | null;
          created_at: string;
          direct_key: string | null;
          id: string;
          last_message_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          community_id?: string | null;
          created_at?: string;
          direct_key?: string | null;
          id?: string;
          last_message_at?: string | null;
        };
        Update: {
          community_id?: string | null;
          created_at?: string;
          direct_key?: string | null;
          id?: string;
          last_message_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'threads_community_id_fkey';
            columns: ['community_id'];
            isOneToOne: true;
            referencedRelation: 'communities';
            referencedColumns: ['id'];
          },
        ];
      };
      user_medals: {
        Row: {
          earned_at: string;
          medal_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          earned_at?: string;
          medal_id: string;
          user_id: string;
        };
        Update: {
          earned_at?: string;
          medal_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_medals_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_prefs: {
        Row: {
          show_message_text: boolean;
          silenced: Database['public']['Enums']['notification_kind'][];
          theme: string;
          units: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          show_message_text?: boolean;
          silenced?: Database['public']['Enums']['notification_kind'][];
          theme?: string;
          units?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          show_message_text?: boolean;
          silenced?: Database['public']['Enums']['notification_kind'][];
          theme?: string;
          units?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_prefs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      xp_entries: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          reason: Database['public']['Enums']['xp_reason'];
          source_id: string;
          step: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          reason: Database['public']['Enums']['xp_reason'];
          source_id: string;
          step?: number;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          reason?: Database['public']['Enums']['xp_reason'];
          source_id?: string;
          step?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'xp_entries_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      activities: { Args: { max_rows?: number; person?: string; since?: string }; Returns: Json };
      add_comment: {
        Args: { body: string; id: string; post: string; reply_to?: string };
        Returns: undefined;
      };
      add_story: { Args: { id: string; input: Json }; Returns: undefined };
      answer_appeal: {
        Args: { accept: boolean; answer?: string; decision: string };
        Returns: undefined;
      };
      answer_connection: { Args: { accept: boolean; person: string }; Returns: undefined };
      answer_member: {
        Args: { accept: boolean; community: string; person: string };
        Returns: undefined;
      };
      answer_message_request: { Args: { accept: boolean; thread: string }; Returns: undefined };
      app_errors: { Args: Record<PropertyKey, never>; Returns: Json };
      appeal: { Args: { body: string; decision: string }; Returns: undefined };
      appeals: { Args: Record<PropertyKey, never>; Returns: Json };
      ask_refund: { Args: { event: string }; Returns: string };
      attach_session: { Args: { order_: string; session: string }; Returns: undefined };
      block: { Args: { person: string }; Returns: undefined };
      blocks_leaving: { Args: { person: string }; Returns: boolean };
      cancel_event: { Args: { event: string }; Returns: undefined };
      challenges: { Args: { community?: string }; Returns: Json };
      check_in: {
        Args: { accuracy_m?: number; code?: string; event: string; lat?: number; lng?: number };
        Returns: Json;
      };
      check_session: { Args: Record<PropertyKey, never>; Returns: undefined };
      checkin_code: { Args: { event: string }; Returns: Json };
      city_ranking: { Args: { city: Database['public']['Enums']['city_id'] }; Returns: Json };
      claim_due_paywall: { Args: { triggers: string[] }; Returns: string };
      claim_transfer: { Args: { order_: string }; Returns: boolean };
      clear_transfer: { Args: { order_: string }; Returns: undefined };
      close_checkout: { Args: { session: string }; Returns: undefined };
      coach_answer: {
        Args: {
          answer: string;
          change: Json;
          person: string;
          question: string;
          source: string;
          usage: Json;
        };
        Returns: undefined;
      };
      coach_apply: { Args: { message: string }; Returns: undefined };
      coach_ask: { Args: { message: string }; Returns: Json };
      coach_clear: { Args: Record<PropertyKey, never>; Returns: undefined };
      coach_messages: { Args: Record<PropertyKey, never>; Returns: Json };
      coach_say: { Args: { message: string; person: string }; Returns: string };
      coach_undo: { Args: { message: string }; Returns: undefined };
      comments: { Args: { after?: string; max_rows?: number; post: string }; Returns: Json };
      communities: {
        Args: {
          after?: number;
          in_city?: Database['public']['Enums']['city_id'];
          mine?: boolean;
          with_sport?: Database['public']['Enums']['sport_id'];
        };
        Returns: Json;
      };
      community_people: { Args: { community: string; wanted?: string }; Returns: Json };
      complete_onboarding: { Args: Record<PropertyKey, never>; Returns: undefined };
      confirm_age: { Args: { birth: string; method: string; person: string }; Returns: undefined };
      connect_health: {
        Args: { device: Database['public']['Enums']['device_id']; version: string };
        Returns: undefined;
      };
      create_challenge: { Args: { id: string; input: Json }; Returns: string };
      create_community: { Args: { id: string; input: Json }; Returns: string };
      create_event: { Args: { id: string; input: Json }; Returns: string };
      delete_activity: { Args: { id: string }; Returns: undefined };
      delete_comment: { Args: { id: string }; Returns: undefined };
      delete_message: { Args: { id: string }; Returns: undefined };
      delete_post: { Args: { id: string }; Returns: undefined };
      disconnect_health: {
        Args: { device: Database['public']['Enums']['device_id'] };
        Returns: undefined;
      };
      edit_comment: { Args: { body: string; id: string }; Returns: undefined };
      edit_post: { Args: { body: string; id: string }; Returns: undefined };
      event_people: { Args: { event: string }; Returns: Json };
      events: {
        Args: {
          after?: string;
          agenda?: boolean;
          connections_only?: boolean;
          free_only?: boolean;
          in_city?: Database['public']['Enums']['city_id'];
          max_rows?: number;
          of_community?: string;
          with_sport?: Database['public']['Enums']['sport_id'];
        };
        Returns: Json;
      };
      export_data: { Args: { password?: string }; Returns: Json };
      feed: { Args: { after?: string; tab?: string }; Returns: Json };
      files_to_check: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket: string;
          id: string;
          path: string;
        }[];
      };
      find_payment: {
        Args: { customer?: string; payment_intent?: string; session?: string };
        Returns: Json;
      };
      finish_payment_event: {
        Args: { error?: string; id: string; provider: string };
        Returns: undefined;
      };
      forget_customer: { Args: { person: string }; Returns: undefined };
      forget_push: { Args: { token: string; which: string }; Returns: undefined };
      get_activity: { Args: { id: string }; Returns: Json };
      get_challenge: { Args: { id: string }; Returns: Json };
      get_community: { Args: { id: string }; Returns: Json };
      get_event: { Args: { id: string }; Returns: Json };
      get_news: { Args: { id: string }; Returns: Json };
      get_post: { Args: { id: string }; Returns: Json };
      get_thread: { Args: { id: string }; Returns: Json };
      get_user: { Args: { person?: string }; Returns: Json };
      guess_password: { Args: { person: string }; Returns: undefined };
      has_consent: { Args: { kind: string }; Returns: boolean };
      health: { Args: Record<PropertyKey, never>; Returns: Json };
      health_arrived: {
        Args: {
          claim: string;
          days: Json;
          person: string;
          since: string;
          what: Database['public']['Enums']['device_id'];
        };
        Returns: undefined;
      };
      health_broken: {
        Args: { claim: string; person: string; what: Database['public']['Enums']['device_id'] };
        Returns: undefined;
      };
      health_claim: {
        Args: { only_device?: Database['public']['Enums']['device_id']; only_for?: string };
        Returns: Json;
      };
      health_history: { Args: { days: number }; Returns: Json };
      health_keep: {
        Args: {
          access_: string;
          claim?: string;
          expires: string;
          person: string;
          refresh_: string;
          version: string;
          what: Database['public']['Enums']['device_id'];
        };
        Returns: undefined;
      };
      health_link: {
        Args: {
          back: string;
          person: string;
          state: string;
          version: string;
          what: Database['public']['Enums']['device_id'];
        };
        Returns: undefined;
      };
      health_link_back: { Args: { state: string }; Returns: string };
      health_link_take: { Args: { person: string; state: string }; Returns: Json };
      health_revocations: { Args: { again?: number[]; done?: number[] }; Returns: Json };
      hide_here: { Args: { lat: number; lng: number }; Returns: undefined };
      hold_entitlement: { Args: { external_id: string; is_held: boolean }; Returns: undefined };
      is_cron_key: { Args: { key: string }; Returns: boolean };
      is_pro: { Args: Record<PropertyKey, never>; Returns: boolean };
      mark_checked: { Args: { files: string[] }; Returns: undefined };
      mark_story_seen: { Args: { person: string }; Returns: undefined };
      mark_thread_read: { Args: { thread: string }; Returns: undefined };
      messages: { Args: { before?: string; max_rows?: number; thread: string }; Returns: Json };
      moderate: {
        Args: {
          action: string;
          days?: number;
          item: string;
          note?: string;
          target: Database['public']['Enums']['report_target'];
        };
        Returns: undefined;
      };
      moderation_log: { Args: Record<PropertyKey, never>; Returns: Json };
      moderation_queue: { Args: Record<PropertyKey, never>; Returns: Json };
      my_decisions: { Args: Record<PropertyKey, never>; Returns: Json };
      my_devices: { Args: Record<PropertyKey, never>; Returns: Json };
      my_followers: { Args: Record<PropertyKey, never>; Returns: Json };
      my_network: { Args: { wanted: string }; Returns: Json };
      my_streak: { Args: Record<PropertyKey, never>; Returns: number };
      my_subscription: { Args: Record<PropertyKey, never>; Returns: Json };
      my_xp: { Args: Record<PropertyKey, never>; Returns: Json };
      note_attempt: { Args: { order_: string }; Returns: undefined };
      notifications: { Args: { before?: string; max_rows?: number }; Returns: Json };
      orphan_files: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket: string;
          path: string;
        }[];
      };
      pay_door: { Args: { buying: boolean }; Returns: undefined };
      payer: { Args: { person: string }; Returns: Json };
      payment_chores: { Args: Record<PropertyKey, never>; Returns: Json };
      peers: { Args: Record<PropertyKey, never>; Returns: Json };
      posts_by: { Args: { community?: string; person?: string; saved?: boolean }; Returns: Json };
      pro_offer: { Args: Record<PropertyKey, never>; Returns: Json };
      publish_activity: { Args: { id: string; input: Json }; Returns: Json };
      publish_post: { Args: { id: string; input: Json }; Returns: string };
      pulse: { Args: Record<PropertyKey, never>; Returns: Json };
      push_claim: { Args: Record<PropertyKey, never>; Returns: Json };
      push_done: {
        Args: { dead: string[]; later: Json; sent: Json; tickets: Json };
        Returns: undefined;
      };
      push_receipts_done: { Args: { dead: string[]; seen: string[] }; Returns: undefined };
      push_receipts_due: { Args: Record<PropertyKey, never>; Returns: Json };
      react_to_message: { Args: { message: string; reaction?: string }; Returns: undefined };
      recommend: { Args: { body: string; person: string }; Returns: undefined };
      refund_before_leaving: { Args: { person: string }; Returns: Json };
      refund_of: { Args: { order_: string }; Returns: Json };
      register_free: { Args: { event: string; lot: string }; Returns: undefined };
      register_push: { Args: { platform: string; token: string }; Returns: undefined };
      remember_search: { Args: { query: string }; Returns: undefined };
      remove_connection: { Args: { person: string }; Returns: undefined };
      remove_news: { Args: { id: string }; Returns: undefined };
      remove_story: { Args: { id: string }; Returns: undefined };
      report: {
        Args: {
          details?: string;
          item: string;
          reason: Database['public']['Enums']['report_reason'];
          target: Database['public']['Enums']['report_target'];
        };
        Returns: undefined;
      };
      report_error: {
        Args: { build: string; message: string; platform: string; screen: string };
        Returns: undefined;
      };
      request_connection: { Args: { person: string }; Returns: undefined };
      reserve_seat: { Args: { event: string; lot: string }; Returns: Json };
      save_checkout: { Args: { person: string; session: string }; Returns: undefined };
      save_customer: { Args: { person: string; stripe_id: string }; Returns: string };
      save_entitlement: {
        Args: {
          cancel_at_period_end: boolean;
          external_id: string;
          is_active: boolean;
          period_end: string;
          person: string;
          plan: string;
          provider: string;
          seen_at: string;
          status: string;
        };
        Returns: undefined;
      };
      save_health: {
        Args: { days: Json; device: Database['public']['Enums']['device_id']; since: string };
        Returns: undefined;
      };
      save_news: { Args: { id: string; news: Json }; Returns: undefined };
      save_route: { Args: { activity: string; points: Json }; Returns: undefined };
      save_seller: { Args: { account: string; person: string; ready: boolean }; Returns: string };
      save_transfer: { Args: { order_: string; transfer: string }; Returns: boolean };
      search: {
        Args: { query: string; sports?: Database['public']['Enums']['sport_id'][] };
        Returns: Json;
      };
      selling: { Args: Record<PropertyKey, never>; Returns: Json };
      send_message: {
        Args: { attachment?: Json; body: string; id: string; thread: string };
        Returns: undefined;
      };
      set_birth_date: { Args: { birth_date: string }; Returns: undefined };
      set_challenge_joined: { Args: { challenge: string; on_: boolean }; Returns: boolean };
      set_comment_like: { Args: { comment: string; on_: boolean }; Returns: undefined };
      set_consent: {
        Args: { granted: boolean; kind: string; version: string };
        Returns: undefined;
      };
      set_following: { Args: { follow: boolean; person: string }; Returns: undefined };
      set_going: { Args: { event: string; on_: boolean }; Returns: undefined };
      set_kudos: { Args: { give: boolean; post: string; reaction?: string }; Returns: undefined };
      set_member: { Args: { community: string; on_: boolean }; Returns: undefined };
      set_moderator: {
        Args: { community: string; on_: boolean; person: string };
        Returns: undefined;
      };
      set_prefs: {
        Args: {
          show_message_text?: boolean;
          silenced?: Database['public']['Enums']['notification_kind'][];
          theme?: string;
          units?: string;
        };
        Returns: undefined;
      };
      set_route_shared: { Args: { activity: string; on_: boolean }; Returns: undefined };
      set_section_visibility: { Args: { sections: Json }; Returns: undefined };
      settle_order: {
        Args: { charge?: string; news: string; order_: string; payment_intent?: string };
        Returns: string;
      };
      share_checkin: { Args: { event: string }; Returns: undefined };
      stories: { Args: Record<PropertyKey, never>; Returns: Json };
      suggestions: {
        Args: {
          after?: string;
          at_level?: Database['public']['Enums']['level'];
          in_city?: Database['public']['Enums']['city_id'];
          max_rows?: number;
          with_sport?: Database['public']['Enums']['sport_id'];
        };
        Returns: Json;
      };
      take_payment_event: {
        Args: { id: string; provider: string; type: string };
        Returns: boolean;
      };
      tell_typing: { Args: { thread: string }; Returns: undefined };
      thread_with: { Args: { person: string }; Returns: string };
      threads: { Args: Record<PropertyKey, never>; Returns: Json };
      unblock: { Args: { person: string }; Returns: undefined };
      unlink_batch: { Args: { person: string }; Returns: number };
      update_community: { Args: { id: string; input: Json }; Returns: undefined };
    };
    Enums: {
      account_status: 'active' | 'suspended' | 'underage';
      activity_source: 'watch' | 'live' | 'manual';
      challenge_unit: 'km' | 'h' | 'workouts';
      city_id: 'rj' | 'sp';
      content_state: 'visible' | 'under_review' | 'removed';
      device_id: 'apple_health' | 'health_connect' | 'garmin' | 'whoop' | 'oura';
      goal_kind:
        'faster_stronger' | 'race' | 'consistency' | 'lose_weight' | 'compete' | 'meet_people';
      level: 'beginner' | 'intermediate' | 'advanced';
      member_role: 'founder' | 'moderator' | 'member';
      member_state: 'active' | 'pending';
      notification_kind:
        | 'kudos'
        | 'comment'
        | 'connection'
        | 'event'
        | 'community'
        | 'plan'
        | 'record'
        | 'moderation';
      order_state:
        'reserved' | 'processing' | 'paid' | 'expired' | 'refunded' | 'failed' | 'disputed';
      post_type: 'workout' | 'achievement' | 'checkin' | 'photo' | 'news' | 'media' | 'community';
      profile_section: 'activity' | 'resume' | 'records' | 'medals' | 'recommendations' | 'health';
      report_reason:
        | 'spam'
        | 'harassment'
        | 'hate'
        | 'nudity'
        | 'violence'
        | 'self_harm'
        | 'minor_safety'
        | 'fraud'
        | 'other';
      report_target: 'post' | 'comment' | 'story' | 'message' | 'profile' | 'community' | 'event';
      sport_id:
        | 'run'
        | 'cycling'
        | 'hyrox'
        | 'crossfit'
        | 'triathlon'
        | 'swim'
        | 'strength'
        | 'padel'
        | 'beach_tennis'
        | 'tennis'
        | 'soccer'
        | 'yoga';
      training_time: 'early' | 'lunch' | 'afternoon' | 'evening' | 'weekend';
      visibility: 'public' | 'connections' | 'private';
      xp_reason: 'workout' | 'checkin' | 'streak' | 'challenge' | 'community';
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
      account_status: ['active', 'suspended', 'underage'],
      activity_source: ['watch', 'live', 'manual'],
      challenge_unit: ['km', 'h', 'workouts'],
      city_id: ['rj', 'sp'],
      content_state: ['visible', 'under_review', 'removed'],
      device_id: ['apple_health', 'health_connect', 'garmin', 'whoop', 'oura'],
      goal_kind: [
        'faster_stronger',
        'race',
        'consistency',
        'lose_weight',
        'compete',
        'meet_people',
      ],
      level: ['beginner', 'intermediate', 'advanced'],
      member_role: ['founder', 'moderator', 'member'],
      member_state: ['active', 'pending'],
      notification_kind: [
        'kudos',
        'comment',
        'connection',
        'event',
        'community',
        'plan',
        'record',
        'moderation',
      ],
      order_state: ['reserved', 'processing', 'paid', 'expired', 'refunded', 'failed', 'disputed'],
      post_type: ['workout', 'achievement', 'checkin', 'photo', 'news', 'media', 'community'],
      profile_section: ['activity', 'resume', 'records', 'medals', 'recommendations', 'health'],
      report_reason: [
        'spam',
        'harassment',
        'hate',
        'nudity',
        'violence',
        'self_harm',
        'minor_safety',
        'fraud',
        'other',
      ],
      report_target: ['post', 'comment', 'story', 'message', 'profile', 'community', 'event'],
      sport_id: [
        'run',
        'cycling',
        'hyrox',
        'crossfit',
        'triathlon',
        'swim',
        'strength',
        'padel',
        'beach_tennis',
        'tennis',
        'soccer',
        'yoga',
      ],
      training_time: ['early', 'lunch', 'afternoon', 'evening', 'weekend'],
      visibility: ['public', 'connections', 'private'],
      xp_reason: ['workout', 'checkin', 'streak', 'challenge', 'community'],
    },
  },
} as const;
