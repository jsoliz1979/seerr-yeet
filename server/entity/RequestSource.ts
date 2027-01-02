import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { MediaRequest } from './MediaRequest';

// Intentionally no inverse property on MediaRequest. Never attach this record
// to the normal request, its API responses, or notification payloads.
@Entity()
export default class RequestSource {
  @PrimaryColumn({ type: 'integer' })
  public requestId: number;

  @ManyToOne(() => MediaRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'requestId',
    foreignKeyConstraintName: 'FK_request_source_request',
  })
  public request: MediaRequest;

  @Column({ type: 'varchar', length: 45, select: false, update: false })
  public address: string;

  @Column({ type: 'boolean', update: false })
  public forwarded: boolean;
}
