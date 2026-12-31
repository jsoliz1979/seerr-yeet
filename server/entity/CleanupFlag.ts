import { DbAwareColumn } from '@server/utils/DbColumnHelper';
import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from './User';

export type CleanupMediaType = 'movie' | 'tv';

/**
 * A user's note that a title in the library can be removed to free up space.
 * Flags never delete anything on their own; the owner reviews them.
 */
@Entity()
@Unique('UQ_cleanup_flag_item_user', ['mediaType', 'externalId', 'user'])
class CleanupFlag {
  @PrimaryGeneratedColumn()
  public id: number;

  @Column({ type: 'varchar' })
  public mediaType: CleanupMediaType;

  /** TMDB id for movies, TVDB id for series. */
  @Column({ type: 'integer' })
  public externalId: number;

  @Column({ type: 'varchar' })
  public title: string;

  @Column({ type: 'integer', nullable: true })
  public year?: number | null;

  @ManyToOne(() => User, {
    eager: true,
    nullable: false,
    onDelete: 'CASCADE',
  })
  @Index()
  public user: User;

  @DbAwareColumn({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  public createdAt: Date;

  constructor(init?: Partial<CleanupFlag>) {
    Object.assign(this, init);
  }
}

export default CleanupFlag;
