CREATE TABLE "daily_health_summaries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"steps" integer,
	"steps_goal" integer,
	"distance_meters" integer,
	"active_calories" integer,
	"basal_calories" integer,
	"total_calories" integer,
	"resting_hr" integer,
	"min_hr" integer,
	"max_hr" integer,
	"moderate_intensity_min" integer,
	"vigorous_intensity_min" integer,
	"avg_stress" integer,
	"max_stress" integer,
	"body_battery_high" integer,
	"body_battery_low" integer,
	"body_battery_charged" integer,
	"body_battery_drained" integer,
	"body_battery_latest" integer,
	"avg_spo2" real,
	"lowest_spo2" real,
	"avg_respiration" real,
	"source" varchar(32) DEFAULT 'garmin' NOT NULL,
	"raw_payload" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "integration_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" varchar(50) NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"api_key" text,
	"access_token" text,
	"access_token_expires_at" timestamp with time zone,
	"key_expires_at" timestamp with time zone,
	"last_sync_at" timestamp with time zone,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" varchar(50) NOT NULL,
	"trigger" varchar(32) NOT NULL,
	"status" varchar(32) NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"summaries_upserted" integer DEFAULT 0 NOT NULL,
	"workouts_upserted" integer DEFAULT 0 NOT NULL,
	"error_message" text
);
--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "garmin_type_key" varchar(100);--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "source" varchar(32) DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "external_id" varchar(128);--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "active_calories" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "distance_meters" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "elevation_gain_meters" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "avg_heart_rate" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "max_heart_rate" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "avg_speed_mps" real;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_daily_health_user_date" ON "daily_health_summaries" USING btree ("user_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_conn_user_provider" ON "integration_connections" USING btree ("user_id","provider");--> statement-breakpoint
CREATE INDEX "idx_sync_runs_user_started" ON "sync_runs" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_workouts_user_source_external" ON "workouts" USING btree ("user_id","source","external_id");