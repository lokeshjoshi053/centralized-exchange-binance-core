import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('reconciliation_issues')
@Index(['status', 'updatedAt'])
export class ReconciliationIssue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'issue_type' })
  issueType: string;

  @Column({ name: 'entity_type' })
  entityType: string;

  @Column({ name: 'entity_id' })
  entityId: string;

  @Column()
  severity: string;

  @Column()
  status: string;

  @Column({ type: 'jsonb', nullable: true })
  details?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
