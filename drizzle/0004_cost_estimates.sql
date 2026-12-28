ALTER TABLE "order_items" ADD COLUMN "cost_estimated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "cost_estimated" boolean DEFAULT false NOT NULL;