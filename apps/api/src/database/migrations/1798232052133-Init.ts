import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1798232052133 implements MigrationInterface {
  name = 'Init1798232052133';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "email" character varying(254) NOT NULL, "password_hash" text NOT NULL, "display_name" character varying(60) NOT NULL, "boulder_scale" character varying(8) NOT NULL DEFAULT 'V', "route_scale" character varying(8) NOT NULL DEFAULT 'YDS', "timezone" character varying(64) NOT NULL DEFAULT 'UTC', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "users_route_scale" CHECK ("route_scale" IN ('YDS', 'FRENCH')), CONSTRAINT "users_boulder_scale" CHECK ("boulder_scale" IN ('V', 'FONT')), CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email")), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "users_email_key" ON "users"  ("email") `);
    await queryRunner.query(
      `CREATE TABLE "auth_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "token_hash" character(64) NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_641507381f32580e8479efc36cd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"  ("token_hash") `,
    );
    await queryRunner.query(
      `CREATE INDEX "auth_sessions_user_idx" ON "auth_sessions"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "locations" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "name" character varying(80) NOT NULL, "kind" character varying(8) NOT NULL, "area" character varying(80), "notes" text, "archived" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "locations_user_name_key" UNIQUE ("user_id", "name"), CONSTRAINT "locations_name_not_blank" CHECK (length(trim("name")) > 0), CONSTRAINT "locations_kind" CHECK ("kind" IN ('GYM', 'CRAG')), CONSTRAINT "PK_7cc1c9e3853b94816c094825e74" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "climbs" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "location_id" uuid NOT NULL, "name" character varying(100) NOT NULL, "discipline" character varying(8) NOT NULL, "grade_scale" character varying(8) NOT NULL, "grade_label" character varying(8) NOT NULL, "grade_index" smallint NOT NULL, "sector" character varying(60), "notes" text, "status" character varying(8) NOT NULL DEFAULT 'NEW', "send_style" character varying(8), "sent_on" date, "tries_to_send" integer NOT NULL DEFAULT '0', "sessions_to_send" integer NOT NULL DEFAULT '0', "total_tries" integer NOT NULL DEFAULT '0', "repeats" integer NOT NULL DEFAULT '0', "retired_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "climbs_name_not_blank" CHECK (length(trim("name")) > 0), CONSTRAINT "climbs_counters" CHECK ("total_tries" >= 0 AND "tries_to_send" >= 0 AND "sessions_to_send" >= 0 AND "repeats" >= 0), CONSTRAINT "climbs_retired_has_date" CHECK (("status" = 'RETIRED') = ("retired_at" IS NOT NULL)), CONSTRAINT "climbs_send_style" CHECK ("send_style" IS NULL OR "send_style" IN ('ONSIGHT', 'FLASH', 'REDPOINT')), CONSTRAINT "climbs_sent_has_style" CHECK (("status" = 'SENT') = ("send_style" IS NOT NULL AND "sent_on" IS NOT NULL)), CONSTRAINT "climbs_status" CHECK ("status" IN ('NEW', 'PROJECT', 'SENT', 'RETIRED')), CONSTRAINT "climbs_grade_index" CHECK ("grade_index" >= 0), CONSTRAINT "climbs_scale_matches_discipline" CHECK (("discipline" = 'BOULDER' AND "grade_scale" IN ('V', 'FONT')) OR ("discipline" = 'ROUTE' AND "grade_scale" IN ('YDS', 'FRENCH'))), CONSTRAINT "climbs_discipline" CHECK ("discipline" IN ('BOULDER', 'ROUTE')), CONSTRAINT "PK_06fae9a48daad4c7270e72f1536" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "climbs_location_idx" ON "climbs"  ("location_id") `);
    await queryRunner.query(
      `CREATE INDEX "climbs_user_status_idx" ON "climbs"  ("user_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "climbing_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "location_id" uuid NOT NULL, "date" date NOT NULL, "duration_minutes" smallint, "energy" smallint, "notes" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "climbing_sessions_energy" CHECK ("energy" IS NULL OR "energy" BETWEEN 1 AND 5), CONSTRAINT "climbing_sessions_duration" CHECK ("duration_minutes" IS NULL OR "duration_minutes" BETWEEN 1 AND 720), CONSTRAINT "PK_90fc0cfd6a99ce7f234a9f11966" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "climbing_sessions_location_idx" ON "climbing_sessions"  ("location_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "climbing_sessions_user_date_idx" ON "climbing_sessions"  ("user_id", "date") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ticks" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "session_id" uuid NOT NULL, "climb_id" uuid NOT NULL, "tries" smallint NOT NULL, "sent" boolean NOT NULL, "had_beta" boolean NOT NULL DEFAULT false, "style" character varying(8) NOT NULL, "notes" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ticks_session_climb_key" UNIQUE ("session_id", "climb_id"), CONSTRAINT "ticks_sent_matches_style" CHECK ("sent" = ("style" <> 'ATTEMPT')), CONSTRAINT "ticks_style" CHECK ("style" IN ('ONSIGHT', 'FLASH', 'REDPOINT', 'REPEAT', 'ATTEMPT')), CONSTRAINT "ticks_tries" CHECK ("tries" BETWEEN 1 AND 200), CONSTRAINT "PK_d29dabc03f2d559d30a1f69ae5b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "ticks_user_idx" ON "ticks"  ("user_id") `);
    await queryRunner.query(`CREATE INDEX "ticks_climb_idx" ON "ticks"  ("climb_id") `);
    await queryRunner.query(
      `ALTER TABLE "auth_sessions" ADD CONSTRAINT "FK_50ccaa6440288a06f0ba693ccc6" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "locations" ADD CONSTRAINT "FK_6315d9b5cb977506b9f747e0974" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbs" ADD CONSTRAINT "FK_0e5d4a15bde3843919ebf4df106" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbs" ADD CONSTRAINT "FK_2d64d13adc91ca807d21f23807e" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbing_sessions" ADD CONSTRAINT "FK_b9ffaf5a708a7236ebce5d84c1f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbing_sessions" ADD CONSTRAINT "FK_4a974b4fbf960922873dcea487d" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticks" ADD CONSTRAINT "FK_b73a9c4aad09b03aea4b3535207" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticks" ADD CONSTRAINT "FK_f245808f4686ba4c219bda40d83" FOREIGN KEY ("session_id") REFERENCES "climbing_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticks" ADD CONSTRAINT "FK_2aca6a927978815f1bd6eb44662" FOREIGN KEY ("climb_id") REFERENCES "climbs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ticks" DROP CONSTRAINT "FK_2aca6a927978815f1bd6eb44662"`);
    await queryRunner.query(`ALTER TABLE "ticks" DROP CONSTRAINT "FK_f245808f4686ba4c219bda40d83"`);
    await queryRunner.query(`ALTER TABLE "ticks" DROP CONSTRAINT "FK_b73a9c4aad09b03aea4b3535207"`);
    await queryRunner.query(
      `ALTER TABLE "climbing_sessions" DROP CONSTRAINT "FK_4a974b4fbf960922873dcea487d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbing_sessions" DROP CONSTRAINT "FK_b9ffaf5a708a7236ebce5d84c1f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbs" DROP CONSTRAINT "FK_2d64d13adc91ca807d21f23807e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "climbs" DROP CONSTRAINT "FK_0e5d4a15bde3843919ebf4df106"`,
    );
    await queryRunner.query(
      `ALTER TABLE "locations" DROP CONSTRAINT "FK_6315d9b5cb977506b9f747e0974"`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_sessions" DROP CONSTRAINT "FK_50ccaa6440288a06f0ba693ccc6"`,
    );
    await queryRunner.query(`DROP INDEX "public"."ticks_climb_idx"`);
    await queryRunner.query(`DROP INDEX "public"."ticks_user_idx"`);
    await queryRunner.query(`DROP TABLE "ticks"`);
    await queryRunner.query(`DROP INDEX "public"."climbing_sessions_user_date_idx"`);
    await queryRunner.query(`DROP INDEX "public"."climbing_sessions_location_idx"`);
    await queryRunner.query(`DROP TABLE "climbing_sessions"`);
    await queryRunner.query(`DROP INDEX "public"."climbs_user_status_idx"`);
    await queryRunner.query(`DROP INDEX "public"."climbs_location_idx"`);
    await queryRunner.query(`DROP TABLE "climbs"`);
    await queryRunner.query(`DROP TABLE "locations"`);
    await queryRunner.query(`DROP INDEX "public"."auth_sessions_user_idx"`);
    await queryRunner.query(`DROP INDEX "public"."auth_sessions_token_hash_key"`);
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
    await queryRunner.query(`DROP INDEX "public"."users_email_key"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
