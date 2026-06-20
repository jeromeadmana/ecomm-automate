CREATE TYPE "public"."ecomm_check_status" AS ENUM('ok', 'error');--> statement-breakpoint
CREATE TYPE "public"."ecomm_event_type" AS ENUM('restock', 'oos', 'qty_threshold');--> statement-breakpoint
CREATE TYPE "public"."ecomm_notify_channel" AS ENUM('email');--> statement-breakpoint
CREATE TYPE "public"."ecomm_notify_status" AS ENUM('pending', 'sent', 'error');--> statement-breakpoint
CREATE TYPE "public"."ecomm_source_type" AS ENUM('api', 'scrape');--> statement-breakpoint
CREATE TYPE "public"."ecomm_task_status" AS ENUM('open', 'done', 'dismissed');--> statement-breakpoint
CREATE TABLE "ecomm_notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"channel" "ecomm_notify_channel" NOT NULL,
	"status" "ecomm_notify_status" DEFAULT 'pending' NOT NULL,
	"error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ecomm_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sku" text,
	"url" text,
	"source_type" "ecomm_source_type" NOT NULL,
	"source_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"target_quantity" integer,
	"check_interval_seconds" integer DEFAULT 300 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_in_stock" boolean,
	"last_quantity" integer,
	"last_checked_at" timestamp with time zone,
	"next_check_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ecomm_products_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "ecomm_stock_checks" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"in_stock" boolean,
	"quantity" integer,
	"price" numeric(12, 2),
	"status" "ecomm_check_status" NOT NULL,
	"error" text,
	"raw" jsonb
);
--> statement-breakpoint
CREATE TABLE "ecomm_stock_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"type" "ecomm_event_type" NOT NULL,
	"from_state" text,
	"to_state" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ecomm_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"event_id" integer,
	"title" text NOT NULL,
	"status" "ecomm_task_status" DEFAULT 'open' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ecomm_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ecomm_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "ecomm_notifications" ADD CONSTRAINT "ecomm_notifications_event_id_ecomm_stock_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."ecomm_stock_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecomm_stock_checks" ADD CONSTRAINT "ecomm_stock_checks_product_id_ecomm_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."ecomm_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecomm_stock_events" ADD CONSTRAINT "ecomm_stock_events_product_id_ecomm_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."ecomm_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecomm_tasks" ADD CONSTRAINT "ecomm_tasks_product_id_ecomm_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."ecomm_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecomm_tasks" ADD CONSTRAINT "ecomm_tasks_event_id_ecomm_stock_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."ecomm_stock_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ecomm_products_due_idx" ON "ecomm_products" USING btree ("active","next_check_at");--> statement-breakpoint
CREATE INDEX "ecomm_stock_checks_product_idx" ON "ecomm_stock_checks" USING btree ("product_id","checked_at");--> statement-breakpoint
CREATE INDEX "ecomm_stock_events_product_idx" ON "ecomm_stock_events" USING btree ("product_id","at");--> statement-breakpoint
CREATE INDEX "ecomm_tasks_status_idx" ON "ecomm_tasks" USING btree ("status","created_at");