import React from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Cpu, Dices, Pencil } from 'lucide-react';
import { Pillar, TopicDetail } from '../types';
import { MathText } from './MathText';

interface TopicDetailPageProps {
  detail: TopicDetail;
  pillars: Pillar[];
  topicDetailsMap: Record<string, TopicDetail>;
  topicAliases: Record<string, string>;
  onBackHome: () => void;
  onSelectTopic: (topicId: string) => void;
  onRunQuery: (query: string) => void;
  onFillQuery: (query: string) => void;
  onOpenCircuitLab?: () => void;
}

export const TopicDetailPage: React.FC<TopicDetailPageProps> = ({
  detail,
  pillars,
  topicDetailsMap,
  topicAliases,
  onBackHome,
  onSelectTopic,
  onRunQuery,
  onFillQuery,
  onOpenCircuitLab,
}) => {
  const currentPillar = pillars.find((p) => p.id === detail.pillar_id);
  const allTopicExamples = detail.sections.flatMap((s) => s.examples);

  const handleRandomTopicExample = () => {
    if (allTopicExamples.length === 0) return;
    const pick = allTopicExamples[Math.floor(Math.random() * allTopicExamples.length)];
    onRunQuery(pick.query);
  };

  const siblingIds: { id: string; label: string }[] = [];
  const seen = new Set<string>();
  if (currentPillar) {
    currentPillar.topics.forEach((t) => {
      const resolved = topicAliases[t.id] || t.id;
      if (topicDetailsMap[resolved] && !seen.has(resolved)) {
        seen.add(resolved);
        siblingIds.push({ id: resolved, label: t.label });
      }
    });
  }
  Object.values(topicDetailsMap).forEach((td) => {
    if (td.pillar_id === detail.pillar_id && !seen.has(td.id)) {
      seen.add(td.id);
      siblingIds.push({ id: td.id, label: td.title });
    }
  });

  return (
    <section className="topic-detail-page" aria-label={`${detail.title} Topic Reference`}>
      <div className="td-breadcrumb-bar">
        <div className="td-breadcrumbs">
          <button type="button" className="td-crumb-btn" onClick={onBackHome}>
            <ArrowLeft size={14} />
            <span>Examples</span>
          </button>
          <ChevronRight size={14} className="td-crumb-sep" />
          <span className="td-crumb-pillar" style={{ color: detail.color }}>
            {detail.pillar_title}
          </span>
          <ChevronRight size={14} className="td-crumb-sep" />
          <span className="td-crumb-current">{detail.title}</span>
        </div>

        <div className="td-pillar-switcher">
          {pillars.map((p) => {
            const firstTopicId = topicAliases[p.topics[0]?.id] || p.topics[0]?.id;
            const isActivePillar = p.id === detail.pillar_id;
            return (
              <button
                key={p.id}
                type="button"
                className={`td-pillar-tab ${isActivePillar ? 'active' : ''}`}
                style={isActivePillar ? { borderColor: p.color, color: p.color } : undefined}
                onClick={() => {
                  if (firstTopicId && topicDetailsMap[firstTopicId]) {
                    onSelectTopic(firstTopicId);
                  }
                }}
              >
                {p.title}
              </button>
            );
          })}
        </div>
      </div>

      <div className="td-layout">
        <aside className="td-sidebar" aria-label={`${detail.pillar_title} topics`}>
          <div className="td-sidebar-heading" style={{ color: detail.color }}>
            {detail.pillar_title}
          </div>
          <nav className="td-sidebar-list">
            {siblingIds.map((item) => {
              const active = item.id === detail.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`td-sidebar-link ${active ? 'active' : ''}`}
                  style={
                    active
                      ? { borderLeftColor: detail.color, color: detail.color }
                      : undefined
                  }
                  onClick={() => onSelectTopic(item.id)}
                >
                  <span>{item.label}</span>
                  {active && <ChevronRight size={14} />}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="td-content">
          <header className="td-hero-card" style={{ borderTopColor: detail.color }}>
            <div className="td-hero-top">
              <div>
                <h2 className="td-title" style={{ color: detail.color }}>
                  {detail.title}
                </h2>
                <p className="td-desc">{detail.description}</p>
              </div>
              <div className="td-hero-actions">
                {onOpenCircuitLab && (detail.id === 'physics' || detail.id === 'engineering') && (
                  <button
                    type="button"
                    className="td-random-btn"
                    style={{ borderColor: detail.color, color: detail.color }}
                    onClick={onOpenCircuitLab}
                  >
                    <Cpu size={14} />
                    <span>Open Circuit Simulator</span>
                  </button>
                )}
                <button
                  type="button"
                  className="td-random-btn"
                  style={{ borderColor: detail.color, color: detail.color }}
                  onClick={handleRandomTopicExample}
                >
                  <Dices size={14} />
                  <span>Random Example</span>
                </button>
              </div>
            </div>
          </header>

          {detail.key_formulas && detail.key_formulas.length > 0 && (
            <section className="td-formulas-card" aria-label="Key Formulas and Theorems">
              <div className="td-formulas-head">
                <BookOpen size={15} style={{ color: detail.color }} />
                <h3>Core Formulas &amp; Reference</h3>
              </div>
              <div className="td-formulas-grid">
                {detail.key_formulas.map((f) => (
                  <article key={f.title} className="td-formula-item">
                    <div className="td-formula-title" style={{ color: detail.color }}>{f.title}</div>
                    <div className="td-formula-math">
                      <MathText latex={f.latex} displayMode />
                    </div>
                    <p className="td-formula-note">{f.note}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          <div className="td-sections-grid">
            {detail.sections.map((section) => (
              <section key={section.title} className="td-section-card">
                <div className="td-section-head">
                  <h3 className="td-section-title" style={{ color: detail.color }}>
                    {section.title}
                  </h3>
                  <p className="td-section-desc">{section.desc}</p>
                </div>

                <div className="td-example-list">
                  {section.examples.map((ex) => (
                    <div key={ex.query} className="td-example-row">
                      <button
                        type="button"
                        className="td-example-run"
                        onClick={() => onRunQuery(ex.query)}
                        title={`Compute: ${ex.query}`}
                      >
                        <span className="td-example-label">{ex.label}</span>
                        <span className="td-example-query mono">{ex.query}</span>
                      </button>
                      <button
                        type="button"
                        className="td-example-edit"
                        onClick={() => onFillQuery(ex.query)}
                        title="Place into input box"
                      >
                        <Pencil size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
