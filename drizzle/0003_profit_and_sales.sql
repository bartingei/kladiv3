CREATE TYPE "public"."order_channel" AS ENUM('online', 'in_person');--> statement-breakpoint
ALTER TYPE "public"."payment_provider" ADD VALUE 'cash';--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "cost" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "channel" "order_channel" DEFAULT 'online' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "cost" integer;--> statement-breakpoint
CREATE INDEX "payments_created_at_index" ON "payments" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "cost_not_negative" CHECK ("products"."cost" >= 0);