import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCleanupFlags1790000000000 implements MigrationInterface {
  name = 'AddCleanupFlags1790000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cleanup_flag" ("id" SERIAL NOT NULL, "mediaType" character varying NOT NULL, "externalId" integer NOT NULL, "title" character varying NOT NULL, "year" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" integer NOT NULL, CONSTRAINT "PK_cleanup_flag" PRIMARY KEY ("id"), CONSTRAINT "UQ_cleanup_flag_item_user" UNIQUE ("mediaType", "externalId", "userId"), CONSTRAINT "FK_cleanup_flag_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION)`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cleanup_flag_user" ON "cleanup_flag" ("userId")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_cleanup_flag_user"`);
    await queryRunner.query(`DROP TABLE "cleanup_flag"`);
  }
}
