import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCleanupFlags1790000000000 implements MigrationInterface {
  name = 'AddCleanupFlags1790000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cleanup_flag" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "mediaType" varchar NOT NULL, "externalId" integer NOT NULL, "title" varchar NOT NULL, "year" integer, "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "userId" integer NOT NULL, CONSTRAINT "UQ_cleanup_flag_item_user" UNIQUE ("mediaType", "externalId", "userId"), CONSTRAINT "FK_cleanup_flag_user" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE NO ACTION)`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cleanup_flag_user" ON "cleanup_flag" ("userId")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_cleanup_flag_user"`);
    await queryRunner.query(`DROP TABLE "cleanup_flag"`);
  }
}
