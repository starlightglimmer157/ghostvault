import { Cpu, Regex, X } from 'lucide-react';
import type { Entity, EntityType } from '../lib/hybridAi';

interface EntityReviewListProps {
  entities: Entity[];
  onToggleEntity: (token: string) => void;
  onRemoveEntity?: (token: string) => void;
}

const TYPE_ORDER: EntityType[] = [
  'PERSON',
  'DOB',
  'ADDRESS',
  'COMPANY',
  'EMAIL',
  'PHONE',
  'ID',
  'ACCOUNT',
];

const TYPE_LABELS: Record<EntityType, string> = {
  PERSON: 'Persons',
  DOB: 'Dates of Birth',
  ADDRESS: 'Addresses',
  COMPANY: 'Organizations',
  EMAIL: 'Email Addresses',
  PHONE: 'Phone Numbers',
  ID: 'Government / Tax IDs',
  ACCOUNT: 'Account Numbers',
};

const TYPE_BADGE_CLASSES: Record<EntityType, string> = {
  PERSON: 'gv-badge-dot gv-badge-dot-danger',
  DOB: 'gv-badge-dot gv-badge-dot-warning',
  ADDRESS: 'gv-badge-dot gv-badge-dot-warning',
  COMPANY: 'gv-badge-dot gv-badge-dot-success',
  EMAIL: 'gv-badge-dot gv-badge-dot-info',
  PHONE: 'gv-badge-dot gv-badge-dot-primary',
  ID: 'gv-badge-dot gv-badge-dot-primary',
  ACCOUNT: 'gv-badge-dot gv-badge-dot-primary',
};

const SOURCE_BADGE_CLASSES = {
  'Gemini Nano': 'gv-badge-primary',
  Regex: 'gv-badge-secondary',
};

export default function EntityReviewList({
  entities,
  onToggleEntity,
  onRemoveEntity,
}: EntityReviewListProps) {
  const grouped = TYPE_ORDER.map((type) => ({
    type,
    items: entities.filter((e) => e.type === type),
  })).filter((g) => g.items.length > 0);

  if (grouped.length === 0) {
    return (
      <div className="gv-card p-3 border-dashed border-gv-border-primary/60 animate-fade-in">
        <p className="gv-body-sm text-gv-text-tertiary text-center">
          No PII entities detected yet. Run a local scan to review and approve redactions.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {grouped.map(({ type, items }) => (
        <div key={type} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="gv-caption text-gv-text-tertiary uppercase tracking-wider">
              {TYPE_LABELS[type]}
            </span>
            <span className="gv-caption font-mono text-gv-text-tertiary">
              {items.filter((i) => i.enabled).length}/{items.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {items.map((e) => (
              <label
                key={e.token}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs cursor-pointer transition-all duration-150 ${
                  e.enabled
                    ? 'bg-gv-bg-tertiary border-gv-border-primary hover:border-gv-accent-500/60 text-gv-text-primary'
                    : 'bg-gv-bg-secondary/50 border-gv-border-primary/50 opacity-50 text-gv-text-tertiary'
                }`}
              >
                <input
                  type="checkbox"
                  checked={e.enabled}
                  onChange={() => onToggleEntity(e.token)}
                  className="w-3.5 h-3.5 rounded border-gv-border-primary text-gv-accent-500 focus:ring-gv-accent-500 shrink-0"
                />
                <span className={`gv-badge shrink-0 ${TYPE_BADGE_CLASSES[e.type]}`}>
                  {e.token}
                </span>
                <span className="text-xs font-medium text-gv-text-primary truncate max-w-[180px]">
                  {e.realValue}
                </span>
                <span
                  className={`gv-badge gv-badge-sm shrink-0 ${SOURCE_BADGE_CLASSES[e.source] || 'gv-badge-secondary'}`}
                >
                  {e.source === 'Gemini Nano' ? (
                    <Cpu className="w-2.5 h-2.5" />
                  ) : (
                    <Regex className="w-2.5 h-2.5" />
                  )}
                </span>
                {e.isCustom && onRemoveEntity && (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.preventDefault();
                      ev.stopPropagation();
                      onRemoveEntity(e.token);
                    }}
                    title="Remove custom entity"
                    aria-label={`Remove ${e.realValue}`}
                    className="ml-0.5 rounded-full p-0.5 text-gv-text-tertiary hover:bg-rose-500/20 hover:text-rose-300 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}