ALTER TABLE "programme" ADD COLUMN "user_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "university" ADD COLUMN "user_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "programme" ADD CONSTRAINT "programme_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university" ADD CONSTRAINT "university_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;