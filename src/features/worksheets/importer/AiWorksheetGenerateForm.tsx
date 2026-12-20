import React, { useState } from 'react';
import { Compass, LayoutTemplate, Layers, Link2, Sparkles, User, Users } from 'lucide-react';
import type { AiWorksheetGenerateRequest } from './aiWorksheetGenerator';
import {
  PEDAGOGICAL_STRATEGIES,
  SKILL_TAG_SPECS,
  WORK_MODE_SPECS,
  type WorksheetPedagogicalStrategy,
  type WorksheetSkillTag,
  type WorksheetWorkMode,
} from '../pedagogicalStrategies';
import type { ScenarioTemplateMode } from '../flow/scenarioTemplates';

export interface ScenarioTemplateApplyParams {
  topic: string;
  strategy: WorksheetPedagogicalStrategy;
  mode: ScenarioTemplateMode;
  workMode: WorksheetWorkMode;
  targetSkills: WorksheetSkillTag[];
}

interface AiWorksheetGenerateFormProps {
  locale: 'el' | 'en';
  initial?: Partial<AiWorksheetGenerateRequest> | null;
  onGenerate: (req: AiWorksheetGenerateRequest) => void;
  onApplyTemplate?: (params: ScenarioTemplateApplyParams) => void;
}

const Stepper: React.FC<{
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}> = ({ label, value, max, onChange }) => (
  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/85 border border-[#dfd8cb]">
    <span className="text-[11.5px] font-bold text-[#1b2a4a] truncate">{label}</span>
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        className="w-6 h-6 rounded-md bg-[#f1ede4] hover:bg-[#e6e0d3] text-[#1b2a4a] font-black text-sm cursor-pointer"
      >
        −
      </button>
      <span className="w-5 text-center text-xs font-black tabular-nums text-[#1b2a4a]">{value}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-6 h-6 rounded-md bg-[#f1ede4] hover:bg-[#e6e0d3] text-[#1b2a4a] font-black text-sm cursor-pointer"
      >
        +
      </button>
    </div>
  </div>
);

const Toggle: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void }> = ({
  label,
  checked,
  onChange,
}) => (
  <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/85 border border-[#dfd8cb] cursor-pointer">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-3.5 h-3.5 accent-[#234978] cursor-pointer"
    />
    <span className="text-[11.5px] font-bold text-[#1b2a4a]">{label}</span>
  </label>
);

/**
 * Compact form for the AI Worksheet Generator (topic + optional textbook link + structure).
 */
export const AiWorksheetGenerateForm: React.FC<AiWorksheetGenerateFormProps> = ({
  locale,
  initial,
  onGenerate,
  onApplyTemplate,
}) => {
  const isEl = locale === 'el';
  const [topic, setTopic] = useState(initial?.topic || '');
  const [gradeLabel, setGradeLabel] = useState(initial?.gradeLabel || '');
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl || '');
  const [mcqCount, setMcqCount] = useState(initial?.mcqCount ?? 4);
  const [trueFalseCount, setTrueFalseCount] = useState(initial?.trueFalseCount ?? 3);
  const [clozeCount, setClozeCount] = useState(initial?.clozeCount ?? 1);
  const [includeHypothesis, setIncludeHypothesis] = useState(initial?.includeHypothesis ?? true);
  const [includeTableGraph, setIncludeTableGraph] = useState(initial?.includeTableGraph ?? true);
  const [includeSimulation, setIncludeSimulation] = useState(initial?.includeSimulation ?? true);
  const [includeOpenQuestion, setIncludeOpenQuestion] = useState(initial?.includeOpenQuestion ?? true);
  const [pedagogicalStrategy, setPedagogicalStrategy] = useState<WorksheetPedagogicalStrategy>(
    initial?.pedagogicalStrategy || 'inquiry_5e'
  );
  const [targetSkills, setTargetSkills] = useState<WorksheetSkillTag[]>(
    initial?.targetSkills && initial.targetSkills.length > 0
      ? initial.targetSkills
      : ['conceptual', 'experimental', 'deductive']
  );
  const [autoConfigureAlbert, setAutoConfigureAlbert] = useState(
    initial?.autoConfigureAlbert ?? true
  );
  const [workMode, setWorkMode] = useState<WorksheetWorkMode>(
    initial?.workMode || 'individual'
  );

  const handleSelectWorkMode = (nextMode: WorksheetWorkMode) => {
    setWorkMode(nextMode);
    if (nextMode === 'group') {
      setTargetSkills((prev) =>
        prev.includes('collaboration') ? prev : [...prev, 'collaboration']
      );
    }
  };

  const activeStrategySpec =
    PEDAGOGICAL_STRATEGIES.find((s) => s.id === pedagogicalStrategy) || PEDAGOGICAL_STRATEGIES[0];

  const handleSelectStrategy = (id: WorksheetPedagogicalStrategy) => {
    setPedagogicalStrategy(id);
    const spec = PEDAGOGICAL_STRATEGIES.find((s) => s.id === id);
    if (spec) setTargetSkills(spec.defaultSkills);
  };

  const toggleSkill = (skill: WorksheetSkillTag) => {
    setTargetSkills((prev) =>
      prev.includes(skill)
        ? prev.length > 1
          ? prev.filter((s) => s !== skill)
          : prev
        : [...prev, skill]
    );
  };

  const canSubmit = topic.trim().length >= 2 || /^https?:\/\//i.test(sourceUrl.trim());

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[#f7f5f0]/80 border border-[#dfd8cb] p-3.5 space-y-2.5">
        <div>
          <div className="text-[10px] font-bold tracking-wider text-[#5c768d] mb-1">
            {isEl ? 'ΘΕΜΑ / ΕΝΟΤΗΤΑ' : 'TOPIC / SECTION'}
          </div>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={isEl ? 'π.χ. Πίεση, Νόμος του Hooke, Οξέα & Βάσεις...' : 'e.g. Pressure, Hooke’s law...'}
            className="w-full px-3 py-2 rounded-lg bg-white border border-[#dfd8cb] text-sm font-semibold text-[#1b2a4a] outline-none focus:border-[#234978]"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#5c768d] mb-1">
              {isEl ? 'ΤΑΞΗ / ΜΑΘΗΜΑ' : 'CLASS / COURSE'}
            </div>
            <input
              type="text"
              value={gradeLabel}
              onChange={(e) => setGradeLabel(e.target.value)}
              placeholder={isEl ? "π.χ. Φυσική Β' Γυμνασίου" : 'e.g. Physics, Grade 8'}
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#dfd8cb] text-xs font-semibold text-[#1b2a4a] outline-none focus:border-[#234978]"
            />
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#5c768d] mb-1 flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              <span>{isEl ? 'LINK ΒΙΒΛΙΟΥ (ΠΡΟΑΙΡΕΤΙΚΟ)' : 'TEXTBOOK LINK (OPTIONAL)'}</span>
            </div>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://ebooks.edu.gr/..."
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#dfd8cb] text-xs font-mono text-[#1b2a4a] outline-none focus:border-[#234978]"
            />
          </div>
        </div>
        <p className="text-[10.5px] text-[#5c768d] leading-snug">
          {isEl
            ? 'Με link από το ebooks.edu.gr το φύλλο ακολουθεί ακριβώς τους ορισμούς & τα παραδείγματα του σχολικού βιβλίου.'
            : 'With an ebooks.edu.gr link, the worksheet follows the textbook definitions & examples exactly.'}
        </p>
      </div>

      {/* Pedagogical Strategy, Target Skills & Albert AI Alignment */}
      <div className="rounded-xl bg-[#eef4fa]/70 border border-[#bfd1e6] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] font-bold tracking-wider text-[#234978] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>
              {isEl
                ? 'ΠΑΙΔΑΓΩΓΙΚΗ ΣΤΟΧΕΥΣΗ & ΣΤΡΑΤΗΓΙΚΗ ΑΛΒΕΡΤΟΥ AI'
                : 'PEDAGOGICAL STRATEGY & ALBERT AI ALIGNMENT'}
            </span>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[#1b2a4a] cursor-pointer">
            <input
              type="checkbox"
              checked={autoConfigureAlbert}
              onChange={(e) => setAutoConfigureAlbert(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#5b21b6] cursor-pointer"
            />
            <span>{isEl ? 'Αυτόματη ρύθμιση Αλβέρτου (Hint / AI)' : 'Auto-configure Albert (Hint / AI)'}</span>
          </label>
        </div>

        {/* Work Mode: Individual vs Group (2-4) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#c8d6e5]/60">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-[#5c768d]">
              {isEl ? 'ΜΟΡΦΗ ΕΡΓΑΣΙΑΣ:' : 'WORK MODE:'}
            </span>
            <div className="inline-flex bg-white/90 p-0.5 rounded-lg border border-[#c8d6e5]">
              <button
                type="button"
                onClick={() => handleSelectWorkMode('individual')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer ${
                  workMode === 'individual'
                    ? 'bg-[#1b2a4a] text-white shadow-xs'
                    : 'text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
              >
                <User className="w-3 h-3" />
                <span>{isEl ? WORK_MODE_SPECS.individual.labelEl : WORK_MODE_SPECS.individual.labelEn}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectWorkMode('group')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer ${
                  workMode === 'group'
                    ? 'bg-[#1b2a4a] text-white shadow-xs'
                    : 'text-[#4a6278] hover:text-[#1b2a4a]'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>{isEl ? WORK_MODE_SPECS.group.labelEl : WORK_MODE_SPECS.group.labelEn}</span>
              </button>
            </div>
          </div>
          <span className="text-[10.5px] text-[#4a6278]">
            {WORK_MODE_SPECS[workMode].summaryEl}
          </span>
        </div>

        {/* Instructional Strategies */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {PEDAGOGICAL_STRATEGIES.map((st) => {
            const active = st.id === pedagogicalStrategy;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectStrategy(st.id)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-extrabold border text-left transition cursor-pointer leading-tight ${
                  active
                    ? 'bg-[#1b2a4a] text-white border-[#1b2a4a] shadow-xs'
                    : 'bg-white/90 text-[#1b2a4a] border-[#c8d6e5] hover:border-[#234978]'
                }`}
              >
                {st.shortLabelEl}
              </button>
            );
          })}
        </div>
        <p className="text-[10.5px] text-[#334155] leading-snug">
          <strong className="text-[#1b2a4a]">{activeStrategySpec.labelEl}:</strong>{' '}
          {activeStrategySpec.summaryEl}. Ο Αλβέρτος AI προσαρμόζει αυτόματα τον τρόπο καθοδήγησης σε αυτή τη στρατηγική.
        </p>

        {/* 5 Target Cognitive Skills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-bold text-[#5c768d] mr-1">
            {isEl ? 'ΔΕΞΙΟΤΗΤΕΣ:' : 'SKILLS:'}
          </span>
          {(Object.keys(SKILL_TAG_SPECS) as WorksheetSkillTag[]).map((sk) => {
            const spec = SKILL_TAG_SPECS[sk];
            const selected = targetSkills.includes(sk);
            return (
              <button
                key={sk}
                type="button"
                onClick={() => toggleSkill(sk)}
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-bold border transition cursor-pointer ${
                  selected
                    ? 'bg-[#234978] text-white border-[#234978]'
                    : 'bg-white text-[#4a6278] border-[#c8d6e5] hover:border-[#234978]'
                }`}
              >
                {selected ? '✓ ' : '+ '}
                {spec.labelEl}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl bg-[#f7f5f0]/80 border border-[#dfd8cb] p-3.5 space-y-2">
        <div className="text-[10px] font-bold tracking-wider text-[#5c768d]">
          {isEl ? 'ΔΟΜΗ ΣΕΝΑΡΙΟΥ (ΓΙΑ AI)' : 'SCENARIO STRUCTURE (FOR AI)'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Stepper label={isEl ? 'Πολλαπλής' : 'Multiple choice'} value={mcqCount} max={8} onChange={setMcqCount} />
          <Stepper label={isEl ? 'Σωστό / Λάθος' : 'True / False'} value={trueFalseCount} max={8} onChange={setTrueFalseCount} />
          <Stepper label={isEl ? 'Συμπλήρωση Κενού' : 'Fill blanks'} value={clozeCount} max={4} onChange={setClozeCount} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Toggle label={isEl ? 'Υπόθεση' : 'Hypothesis'} checked={includeHypothesis} onChange={setIncludeHypothesis} />
          <Toggle label={isEl ? 'Πίνακας + Διάγραμμα' : 'Table + Graph'} checked={includeTableGraph} onChange={setIncludeTableGraph} />
          <Toggle label={isEl ? 'Προσομοίωση PhET' : 'PhET simulation'} checked={includeSimulation} onChange={setIncludeSimulation} />
          <Toggle label={isEl ? 'Ανοιχτή ερώτηση' : 'Open question'} checked={includeOpenQuestion} onChange={setIncludeOpenQuestion} />
        </div>
      </div>

      {/* Ready-Made Templates (No AI, 0€) + AI Generation Bar */}
      {onApplyTemplate && (
        <div className="rounded-xl bg-[#eef3f8]/80 border border-[#c8d6e5] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-[#1b2a4a]">
              {isEl
                ? 'Έτοιμο Template Σεναρίου (Χωρίς AI • Άμεσα σε Ενιαία Σελίδα)'
                : 'Ready-Made Scenario Template (No AI • Instant Flow Page)'}
            </div>
            <div className="text-[10.5px] text-[#4a6278]">
              {isEl
                ? `Χρησιμοποιεί τις φάσεις της στρατηγικής «${activeStrategySpec.shortLabelEl}» και ρυθμίζει αυτόματα τον Αλβέρτο.`
                : `Creates the phases of "${activeStrategySpec.shortLabelEl}" and configures Albert automatically.`}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onApplyTemplate({
                  topic: topic.trim(),
                  strategy: pedagogicalStrategy,
                  mode: 'skeleton',
                  workMode,
                  targetSkills,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#f7f5f0] border border-[#1b2a4a]/35 text-[#1b2a4a] text-[11px] font-extrabold shadow-2xs transition cursor-pointer"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>{isEl ? '1. Καθαρός Σκελετός' : '1. Clean Skeleton'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyTemplate({
                  topic: topic.trim(),
                  strategy: pedagogicalStrategy,
                  mode: 'with-starters',
                  workMode,
                  targetSkills,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#234978] hover:bg-[#1b2a4a] text-white text-[11px] font-extrabold shadow-xs transition cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isEl ? '2. Σκελετός + Block Έναρξης' : '2. Skeleton + Starter Blocks'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10.5px] text-[#5c768d] max-w-md leading-snug">
          {isEl
            ? '1 κλήση AI • ~15–40 δευτ. • Θα δεις προεπισκόπηση για να διορθώσεις ή να αφαιρέσεις ό,τι θέλεις πριν μπει στη σελίδα.'
            : '1 AI call • ~15–40 s • You review & edit everything before it is inserted.'}
        </p>
        <button
          type="button"
          disabled={!canSubmit}
          onClick={() =>
            onGenerate({
              topic: topic.trim(),
              gradeLabel: gradeLabel.trim(),
              sourceUrl: sourceUrl.trim() || undefined,
              mcqCount,
              trueFalseCount,
              clozeCount,
              includeHypothesis,
              includeTableGraph,
              includeSimulation,
              includeOpenQuestion,
              pedagogicalStrategy,
              targetSkills,
              workMode,
              autoConfigureAlbert,
              locale,
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] disabled:opacity-45 text-white text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isEl ? 'Δημιουργία Σεναρίου με AI' : 'Generate Scenario with AI'}</span>
        </button>
      </div>
    </div>
  );
};

export default AiWorksheetGenerateForm;
