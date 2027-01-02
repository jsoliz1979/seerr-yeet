import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRequestSource1798864874036 implements MigrationInterface {
  name = 'AddRequestSource1798864874036';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "request_source" (
        "requestId" integer NOT NULL PRIMARY KEY,
        "address" varchar(45) NOT NULL,
        "forwarded" boolean NOT NULL,
        CONSTRAINT "FK_request_source_request" FOREIGN KEY ("requestId")
          REFERENCES "media_request" ("id") ON DELETE CASCADE
      )`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "request_source"`);
  }
}
