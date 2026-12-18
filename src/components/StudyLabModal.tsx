import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  HelpCircle,
  Layers,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { PinnedNote, QuizItem } from '../types';
import { MathText } from './MathText';

interface StudyLabModalProps {
  open: boolean;
  initialTab: 'quiz' | 'notebook' | 'flashcards';
  pins: PinnedNote[];
  onClose: () => void;
  onRemovePin: (id: string) => void;
  onRunQuery: (q: string) => void;
}

type QuizTopic = 'calculus' | 'algebra' | 'chemistry' | 'physics' | 'circuits' | 'diffeq' | 'series';

interface Flashcard {
  id: string;
  deck: 'Calculus' | 'Laplace & ODE' | 'Physics' | 'Circuits & Logic' | 'Resistor Codes';
  front: string;
  backLatex: string;
  note: string;
}

const FLASHCARDS: Flashcard[] = [
  {
    id: 'fc-1',
    deck: 'Calculus',
    front: 'Integration by Parts Identity',
    backLatex: '\\int u\\,dv = u v - \\int v\\,du',
    note: 'Choose u by LIATE (Log, Inverse trig, Algebraic, Trig, Exponential).',
  },
  {
    id: 'fc-2',
    deck: 'Calculus',
    front: 'Euler–Maclaurin Series for eˣ',
    backLatex: 'e^x = \\sum_{n=0}^{\\infty} \\frac{x^n}{n!} = 1 + x + \\frac{x^2}{2} + \\frac{x^3}{6} + \\cdots',
    note: 'Converges absolutely for all complex and real x.',
  },
  {
    id: 'fc-3',
    deck: 'Laplace & ODE',
    front: 'Laplace Transform of Second Derivative',
    backLatex: '\\mathcal{L}\\{y\'\'(t)\\} = s^2 Y(s) - s\\,y(0) - y\'(0)',
    note: 'Converts linear constant-coefficient ODEs directly into algebraic rational functions.',
  },
  {
    id: 'fc-4',
    deck: 'Laplace & ODE',
    front: 'Damped Harmonic Oscillator Laplace Pair',
    backLatex: '\\mathcal{L}\\{e^{-at}\\sin(\\omega t)\\} = \\frac{\\omega}{(s+a)^2 + \\omega^2}',
    note: 'Poles at s = -a ± jω control decay rate and ringing frequency.',
  },
  {
    id: 'fc-5',
    deck: 'Physics',
    front: 'Relativistic Lorentz Factor & Time Dilation',
    backLatex: '\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}},\\quad \\Delta t = \\gamma\\,\\Delta\\tau',
    note: 'At v = 0.8c, γ = 5/3 ≈ 1.667; clocks run slower by γ.',
  },
  {
    id: 'fc-6',
    deck: 'Physics',
    front: 'Planetary Escape Velocity & Kepler Vis-Viva',
    backLatex: 'v_e = \\sqrt{\\frac{2GM}{R}},\\quad v^2 = GM\\left(\\frac{2}{r} - \\frac{1}{a}\\right)',
    note: 'Escape speed is √2 times circular orbital speed at radius R.',
  },
  {
    id: 'fc-7',
    deck: 'Circuits & Logic',
    front: 'RC Filter Cutoff (-3 dB) & RLC Resonance',
    backLatex: 'f_c = \\frac{1}{2\\pi R C},\\quad f_0 = \\frac{1}{2\\pi\\sqrt{LC}}',
    note: 'At f_c, capacitive reactance equals R and phase hits ±45°.',
  },
  {
    id: 'fc-8',
    deck: 'Circuits & Logic',
    front: 'De Morgan’s Laws (NAND / NOR Equivalence)',
    backLatex: '\\overline{A \\cdot B} = \\overline{A} + \\overline{B},\\quad \\overline{A + B} = \\overline{A} \\cdot \\overline{B}',
    note: 'Any combinational circuit can be built strictly using NAND or NOR gates.',
  },
  {
    id: 'fc-9',
    deck: 'Resistor Codes',
    front: '4-Band Standard Resistor Colors (1kΩ, 4.7kΩ, 10kΩ)',
    backLatex: '\\text{1 k}\\Omega = \\text{Brn-Blk-Red},\\quad \\text{4.7 k}\\Omega = \\text{Yel-Vio-Red},\\quad \\text{10 k}\\Omega = \\text{Brn-Blk-Org}',
    note: 'BBROYGBVGW: 0-Black, 1-Brown, 2-Red, 3-Orange, 4-Yellow, 5-Green, 6-Blue, 7-Violet, 8-Gray, 9-White.',
  },
  {
    id: 'fc-10',
    deck: 'Resistor Codes',
    front: 'Tolerance Band Values (Gold, Silver, Brown)',
    backLatex: '\\text{Brown} = \\pm 1\\%,\\quad \\text{Gold} = \\pm 5\\%,\\quad \\text{Silver} = \\pm 10\\%',
    note: '1% metal-film precision resistors are standard for op-amp and DAC bridges.',
  },
];

const QUIZ_TOPICS: { id: QuizTopic; label: string }[] = [
  { id: 'calculus', label: 'Calculus' },
  { id: 'algebra', label: 'Algebra' },
  { id: 'physics', label: 'Physics' },
  { id: 'circuits', label: 'Circuits' },
  { id: 'diffeq', label: 'Diff Eq' },
  { id: 'series', label: 'Series' },
  { id: 'chemistry', label: 'Chemistry' },
];

function answersRoughlyMatch(user: string, expected: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/[()]/g, '');
  const u = norm(user);
  const e = norm(expected);
  if (!u) return false;
  if (u === e || e.includes(u)) return u.length >= Math.min(3, e.length);
  const uNum = parseFloat(user.replace(/[^0-9eE.+\\-]/g, ''));
  const eNum = parseFloat(expected.replace(/[^0-9eE.+\\-]/g, ''));
  if (Number.isFinite(uNum) && Number.isFinite(eNum)) {
    return Math.abs(uNum - eNum) <= Math.max(0.05, Math.abs(eNum) * 0.04);
  }
  return false;
}

export const StudyLabModal: React.FC<StudyLabModalProps> = ({
  open,
  initialTab,
  pins,
  onClose,
  onRemovePin,
  onRunQuery,
}) => {
  const [tab, setTab] = useState<'quiz' | 'notebook' | 'flashcards'>(initialTab);
  const [topic, setTopic] = useState<QuizTopic>('calculus');
  const [quiz, setQuiz] = useState<QuizItem | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [gradeStatus, setGradeStatus] = useState<'none' | 'correct' | 'review'>('none');
  const [loading, setLoading] = useState(false);

  const [stats, setStats] = useState<{ solved: number; streak: number; bestStreak: number }>(() => {
    try {
      return JSON.parse(localStorage.getItem('mind_study_stats') || '{"solved":0,"streak":0,"bestStreak":0}');
    } catch {
      return { solved: 0, streak: 0, bestStreak: 0 };
    }
  });

  // Flashcards state
  const [fcDeck, setFcDeck] = useState<string>('All');
  const [fcIdx, setFcIdx] = useState<number>(0);
  const [fcFlipped, setFcFlipped] = useState<boolean>(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const filteredCards = useMemo(
    () => (fcDeck === 'All' ? FLASHCARDS : FLASHCARDS.filter((c) => c.deck === fcDeck)),
    [fcDeck]
  );
  const currentCard = filteredCards[fcIdx % Math.max(1, filteredCards.length)] || FLASHCARDS[0];

  const loadQuiz = (t: QuizTopic) => {
    setLoading(true);
    setUserAnswer('');
    setShowHint(false);
    setRevealed(false);
    setGradeStatus('none');
    fetch(`/api/quiz?topic=${t}`)
      .then((r) => r.json())
      .then((data) => setQuiz(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open && tab === 'quiz' && !quiz) {
      loadQuiz(topic);
    }
  }, [open, tab, quiz, topic]);

  if (!open) return null;

  const handleCheckAnswer = () => {
    if (!quiz) return;
    if (!revealed) {
      const ok = answersRoughlyMatch(userAnswer, quiz.answer);
      setGradeStatus(ok ? 'correct' : 'review');
      setStats((prev) => {
        const nextStreak = ok ? prev.streak + 1 : 0;
        const next = {
          solved: prev.solved + (ok ? 1 : 0),
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
        };
        localStorage.setItem('mind_study_stats', JSON.stringify(next));
        return next;
      });
    }
    setRevealed(true);
  };

  const exportMarkdown = () => {
    const md = pins
      .map(
        (p) =>
          `## ${p.title} (${p.domain})\n**Query:** \`${p.query}\`\n${p.latex ? `$$\n${p.latex}\n$$\n` : ''}${p.primary ? `**Result:** ${p.primary}\n` : ''}`
      )
      .join('\n---\n\n');
    const blob = new Blob([`# Mind Research Notebook\n\n${md}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mind-research-notebook.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Study Lab & Research Notebook">
      <div className="modal-panel">
        <div className="modal-header">
          <div className="modal-tabs">
            <button
              type="button"
              className={`modal-tab ${tab === 'quiz' ? 'active' : ''}`}
              onClick={() => setTab('quiz')}
            >
              <Brain size={16} />
              <span>Practice Lab</span>
            </button>
            <button
              type="button"
              className={`modal-tab ${tab === 'flashcards' ? 'active' : ''}`}
              onClick={() => setTab('flashcards')}
            >
              <Layers size={16} />
              <span>Flashcards ({FLASHCARDS.length})</span>
            </button>
            <button
              type="button"
              className={`modal-tab ${tab === 'notebook' ? 'active' : ''}`}
              onClick={() => setTab('notebook')}
            >
              <BookMarked size={16} />
              <span>Notebook ({pins.length})</span>
            </button>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {tab === 'quiz' && (
          <div className="modal-body">
            <div className="study-streak-strip mono">
              <span><Flame size={14} className="streak-ico" /> Streak: <strong>{stats.streak}</strong> (Best {stats.bestStreak})</span>
              <span><Award size={14} className="award-ico" /> Mastered: <strong>{stats.solved}</strong></span>
            </div>

            <div className="quiz-topic-bar">
              {QUIZ_TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`quiz-topic-pill ${topic === t.id ? 'active' : ''}`}
                  onClick={() => {
                    setTopic(t.id);
                    loadQuiz(t.id);
                  }}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                className="quiz-refresh-btn"
                onClick={() => loadQuiz(topic)}
                disabled={loading}
              >
                <RefreshCw size={14} />
                <span>New Problem</span>
              </button>
            </div>

            {quiz && (
              <div className="quiz-card">
                <div className="quiz-badge">{quiz.topic} Challenge</div>
                <p className="quiz-question">{quiz.question}</p>
                <div className="quiz-latex">
                  <MathText latex={quiz.latex} displayMode />
                </div>

                <div className="quiz-input-row">
                  <input
                    type="text"
                    className="quiz-input mono"
                    placeholder="Type your answer…"
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                  />
                  <button
                    type="button"
                    className="quiz-btn-secondary"
                    onClick={() => setShowHint((h) => !h)}
                  >
                    <HelpCircle size={15} />
                    <span>Hint</span>
                  </button>
                  <button
                    type="button"
                    className="quiz-btn-primary"
                    onClick={handleCheckAnswer}
                  >
                    <CheckCircle2 size={15} />
                    <span>Check / Reveal</span>
                  </button>
                </div>

                {showHint && <div className="quiz-hint">Hint: {quiz.hint}</div>}

                {revealed && (
                  <div className={`quiz-answer-box ${gradeStatus === 'correct' ? 'graded-ok' : ''}`}>
                    {gradeStatus === 'correct' && (
                      <div className="grade-banner-ok">Correct! Streak incremented.</div>
                    )}
                    <div>
                      <strong>Exact Answer:</strong> <span className="mono">{quiz.answer}</span>
                    </div>
                    <button
                      type="button"
                      className="quiz-solve-link"
                      onClick={() => {
                        onRunQuery(quiz.compute_query);
                        onClose();
                      }}
                    >
                      Open Full Step-by-Step Derivation in Mind →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'flashcards' && (
          <div className="modal-body">
            <div className="quiz-topic-bar">
              {['All', 'Calculus', 'Laplace & ODE', 'Physics', 'Circuits & Logic', 'Resistor Codes'].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`quiz-topic-pill ${fcDeck === d ? 'active' : ''}`}
                  onClick={() => {
                    setFcDeck(d);
                    setFcIdx(0);
                    setFcFlipped(false);
                  }}
                >
                  {d}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`fc-card ${fcFlipped ? 'flipped' : ''}`}
              onClick={() => setFcFlipped((f) => !f)}
            >
              <div className="fc-deck-tag">{currentCard.deck} • Card {(fcIdx % filteredCards.length) + 1}/{filteredCards.length}</div>
              {!fcFlipped ? (
                <div className="fc-front">
                  <h3>{currentCard.front}</h3>
                  <span className="fc-tap-hint"><RotateCw size={14} /> Click card to flip formula</span>
                </div>
              ) : (
                <div className="fc-back">
                  <div className="fc-math">
                    <MathText latex={currentCard.backLatex} displayMode />
                  </div>
                  <p className="fc-note">{currentCard.note}</p>
                </div>
              )}
            </button>

            <div className="fc-nav-row">
              <button
                type="button"
                className="quiz-btn-secondary"
                onClick={() => {
                  setFcIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
                  setFcFlipped(false);
                }}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <button type="button" className="quiz-btn-secondary" onClick={() => setFcFlipped((f) => !f)}>
                <RotateCw size={14} /> Flip
              </button>
              <button
                type="button"
                className="quiz-btn-primary"
                onClick={() => {
                  setFcIdx((i) => (i + 1) % filteredCards.length);
                  setFcFlipped(false);
                }}
              >
                Next Card <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}

        {tab === 'notebook' && (
          <div className="modal-body">
            {pins.length === 0 ? (
              <div className="notebook-empty">
                Pin any solved equation, integral, element, or map pod to build your downloadable research sheet.
              </div>
            ) : (
              <>
                <div className="notebook-actions">
                  <button type="button" className="quiz-btn-primary" onClick={exportMarkdown}>
                    Export Notebook (.md + LaTeX)
                  </button>
                </div>
                <div className="notebook-list">
                  {pins.map((p) => (
                    <div key={p.id} className="notebook-card">
                      <div className="notebook-card-top">
                        <div>
                          <span className="notebook-domain">{p.domain}</span>
                          <h4>{p.title}</h4>
                        </div>
                        <button
                          type="button"
                          className="notebook-del"
                          onClick={() => onRemovePin(p.id)}
                          title="Remove pin"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="notebook-query mono"
                        onClick={() => {
                          onRunQuery(p.query);
                          onClose();
                        }}
                      >
                        {p.query}
                      </button>
                      {p.latex && (
                        <div className="notebook-latex">
                          <MathText latex={p.latex} />
                        </div>
                      )}
                      {p.primary && <div className="notebook-primary">{p.primary}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
