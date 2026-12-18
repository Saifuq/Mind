import React, { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Apple,
  Atom,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  ChevronRight,
  Cog,
  Compass,
  Cpu,
  Film,
  FlaskConical,
  Gem,
  Globe,
  Globe2,
  HeartPulse,
  Landmark,
  Languages,
  LayoutGrid,
  ListChecks,
  MapPinned,
  Music,
  Orbit,
  PieChart,
  Plane,
  Scale,
  Sigma,
  Sparkles,
  Spline,
  Triangle,
  UserCheck,
  Variable,
  Wallet,
} from 'lucide-react';
import { Pillar } from '../types';

const ICON_MAP: Record<string, LucideIcon> = {
  ListChecks,
  PieChart,
  Variable,
  Spline,
  Sigma,
  Triangle,
  Activity,
  BarChart3,
  Scale,
  Orbit,
  Atom,
  Cog,
  Cpu,
  Globe2,
  Gem,
  Plane,
  UserCheck,
  Film,
  CalendarDays,
  Languages,
  Landmark,
  Apple,
  MapPinned,
  BookOpen,
  HeartPulse,
  Wallet,
  Sparkles,
  Music,
  FlaskConical,
  Calculator,
  Compass,
  Globe,
};

interface CategoryGridProps {
  pillars: Pillar[];
  onSelectTopic: (topicId: string) => void;
  onRunQuery: (query: string) => void;
}

export const CategoryGrid: React.FC<CategoryGridProps> = ({
  pillars,
  onSelectTopic,
  onRunQuery,
}) => {
  const [expandedMore, setExpandedMore] = useState<Record<string, boolean>>({});

  const toggleMore = (pillarId: string) => {
    setExpandedMore((prev) => ({ ...prev, [pillarId]: !prev[pillarId] }));
  };

  return (
    <section className="category-grid-section" aria-label="Knowledge Topics">
      <div className="category-columns">
        {pillars.map((pillar) => {
          const isMoreOpen = Boolean(expandedMore[pillar.id]);

          return (
            <div key={pillar.id} className={`category-col accent-${pillar.accent}`}>
              <button
                type="button"
                className="pillar-header"
                style={{ color: pillar.color }}
                onClick={() => {
                  const first = pillar.topics[0];
                  if (first) onSelectTopic(first.id);
                }}
              >
                <span>{pillar.title}</span>
                <ChevronRight size={18} />
              </button>

              <div className="topic-cards-stack">
                {pillar.topics.map((topic) => {
                  const IconComp = ICON_MAP[topic.icon] || Calculator;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      className="topic-tile"
                      onClick={() => onSelectTopic(topic.id)}
                      title={`Browse all ${topic.label} sections and examples`}
                    >
                      <span className="topic-icon" style={{ color: pillar.color }}>
                        <IconComp size={20} />
                      </span>
                      <span className="topic-label">{topic.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="more-topics-tile"
                  style={{ borderColor: pillar.color }}
                  onClick={() => toggleMore(pillar.id)}
                >
                  <span className="topic-icon" style={{ color: pillar.color }}>
                    <LayoutGrid size={20} />
                  </span>
                  <span className="topic-label">
                    {isMoreOpen ? 'Fewer Topics «' : 'More Topics »'}
                  </span>
                </button>

                {isMoreOpen && (
                  <div className="more-topics-panel" style={{ borderColor: pillar.color }}>
                    {pillar.more_topics.map((mt) => (
                      <div key={mt.label} className="more-topic-group">
                        <button
                          type="button"
                          className="more-topic-heading"
                          onClick={() => {
                            if (mt.label.toLowerCase().includes('number theory')) {
                              onSelectTopic('number-theory');
                            } else if (mt.label.toLowerCase().includes('linear algebra')) {
                              onSelectTopic('algebra');
                            } else if (mt.label.toLowerCase().includes('constant')) {
                              onSelectTopic('physics');
                            } else if (mt.label.toLowerCase().includes('series')) {
                              onSelectTopic('calculus');
                            } else if (mt.label.toLowerCase().includes('stoichiometry')) {
                              onSelectTopic('chemistry');
                            } else if (mt.label.toLowerCase().includes('astrophysics')) {
                              onSelectTopic('earth-sciences');
                            } else {
                              onRunQuery(mt.query);
                            }
                          }}
                        >
                          {mt.label} ›
                        </button>
                        <div className="drawer-chips">
                          {mt.examples.map((ex) => (
                            <button
                              key={ex}
                              type="button"
                              className="example-chip"
                              onClick={() => onRunQuery(ex)}
                            >
                              <span className="mono">{ex}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
