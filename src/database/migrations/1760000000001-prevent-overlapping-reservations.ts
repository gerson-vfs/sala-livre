import type { MigrationInterface, QueryRunner } from 'typeorm';

export const RESERVATION_OVERLAP_CONSTRAINT = 'reservations_no_active_overlap';

export class PreventOverlappingReservations1760000000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS btree_gist');
    await queryRunner.query(`
      ALTER TABLE reservations
      ADD CONSTRAINT ${RESERVATION_OVERLAP_CONSTRAINT}
      EXCLUDE USING gist (
        room_id WITH =,
        (tstzrange(start_at, end_at, '[)')) WITH &&
      ) WHERE (status = 'active')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE reservations DROP CONSTRAINT ${RESERVATION_OVERLAP_CONSTRAINT}`);
  }
}
