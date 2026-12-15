CREATE TABLE "credit_balance" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"balance" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_balance_nonnegative" CHECK ("credit_balance"."balance" >= 0)
);
--> statement-breakpoint
CREATE TABLE "credit_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"delta" integer NOT NULL,
	"reason" text NOT NULL,
	"operation" text,
	"request_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_ledger_delta_nonzero" CHECK ("credit_ledger"."delta" <> 0),
	CONSTRAINT "credit_ledger_reason_valid" CHECK ("credit_ledger"."reason" in ('grant', 'spend', 'refund', 'adjust')),
	CONSTRAINT "credit_ledger_operation_valid" CHECK ("credit_ledger"."operation" is null or "credit_ledger"."operation" in ('generate', 'chat', 'reverse'))
);
--> statement-breakpoint
ALTER TABLE "credit_balance" ADD CONSTRAINT "credit_balance_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credit_ledger_by_user" ON "credit_ledger" USING btree ("user_id","created_at");
--> statement-breakpoint
ALTER TABLE "credit_balance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_balance" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "credit_balance_tenant" ON "credit_balance";
CREATE POLICY "credit_balance_tenant" ON "credit_balance"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "credit_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_ledger" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "credit_ledger_tenant" ON "credit_ledger";
CREATE POLICY "credit_ledger_tenant" ON "credit_ledger"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
