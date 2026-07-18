import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * Shared surface for every persisted entity: an integer surrogate key plus
 * audit timestamps. Integer keys are used deliberately to match the public API
 * contract in the spec (e.g. `variant_id: 12`); the README documents when a
 * switch to UUID/bigint would be warranted.
 */
export abstract class BaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
