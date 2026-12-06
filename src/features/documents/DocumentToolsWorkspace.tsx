import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  History,
  PenTool,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  countWords,
  generateAcademicAnswer,
  transformWritingLocally,
  type AnswerMode,
  type ExternalStudyReference,
  type GeneratedAnswer,
  type WritingAction,
} from '../../lib/documents/answerAndWritingEngine';
import {
  exportReviewerToDocx,
  exportReviewerToPdf,
} from '../../lib/documents/documentExporter';
import { extractTextFromStudyFile } from '../../lib/documents/fileExtractors';
import { searchRelatedStudies } from '../../lib/documents/relatedStudiesService';
import {
  buildReviewerDocument,
  checkReviewerCoverage,
  type CoverageReport,
  type ReviewerDocument,
} from '../../lib/documents/reviewerEngine';
import type { ScheduleRule } from '../../types/schedule';
import type { SubjectResource } from '../../types/study';
import { useAuth } from '../auth/AuthContext';
import {
  hasProcessingConsent,
  recordProcessingConsent,
} from '../privacy/dataManagementService';
import { createSubjectResource } from '../study/resourceService';

interface DocumentToolsWorkspaceProps {
  rules: ScheduleRule[];
  resources: SubjectResource[];
  onResourcesChange: () => Promise<void>;
}

type ToolTab = 'reviewer' | 'answer' | 'editor' | 'studies';

export function DocumentToolsWorkspace({
  rules,
  resources,
  onResourcesChange,
}: DocumentToolsWorkspaceProps) {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState<ToolTab>('reviewer');
  const [consented, setConsented] = useState(() =>
    user ? hasProcessingConsent(user.id) : false
  );

  // Reviewer Builder state
  const [sourceText, setSourceText] = useState('');
  const [reviewerTitle, setReviewerTitle] = useState('');
  const [subjectCode, setSubjectCode] = useState(rules[0]?.subject_code ?? '');
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [reviewer, setReviewer] = useState<ReviewerDocument | null>(null);
  const [coverage, setCoverage] = useState<CoverageReport | null>(null);

  // Answer Generator state
  const [question, setQuestion] = useState('');
  const [answerMode, setAnswerMode] = useState<AnswerMode>('source_plus_explanation');
  const [answer, setAnswer] = useState<GeneratedAnswer | null>(null);

  // Writing Editor state (with undo/redo & version history)
  const [editorText, setEditorText] = useState('');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [versions, setVersions] = useState<{ ts: string; label: string; text: string }[]>([]);
  const [preservedCitations, setPreservedCitations] = useState<string[]>([]);

  // Related Studies state
  const [studyQuery, setStudyQuery] = useState('');
  const [studies, setStudies] = useState<ExternalStudyReference[]>([]);
  const [searchingStudies, setSearchingStudies] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user) return null;

  function ensureConsent(): boolean {
    if (consented) return true;
    setError('Please acknowledge the one-time document processing policy below first.');
    return false;
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !ensureConsent()) return;

    setError(null);
    setNotice(null);
    try {
      setExtractStatus('Extracting text locally...');
      const text = await extractTextFromStudyFile(file, setExtractStatus);
      setSourceText(text);
      if (!reviewerTitle) {
        setReviewerTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setNotice(`Extracted ${countWords(text)} words from "${file.name}" locally.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File extraction failed.');
    } finally {
      setExtractStatus(null);
    }
  }

  function handleBuildReviewer() {
    if (!ensureConsent()) return;
    setError(null);
    if (!sourceText.trim()) {
      setError('Upload a PDF/DOCX/PPTX/Image or paste study material first.');
      return;
    }
    const built = buildReviewerDocument(sourceText, {
      title: reviewerTitle,
      subjectCode,
      studentName: profile?.full_name ?? undefined,
    });
    const cov = checkReviewerCoverage(sourceText, built);
    setReviewer(built);
    setCoverage(cov);
    setNotice(`Reviewer built with ${built.sections.length} section(s) and ${built.allKeyTerms.length} key term(s).`);
  }

  async function handleGenerateAnswer() {
    setError(null);
    if (!question.trim()) {
      setError('Enter an academic question first.');
      return;
    }
    let extRefs: ExternalStudyReference[] = [];
    if (answerMode === 'research_assisted') {
      try {
        extRefs = await searchRelatedStudies(question);
      } catch {
        // Offline or API error: degrade gracefully to local sources
      }
    }
    setAnswer(generateAcademicAnswer(question, answerMode, resources, extRefs));
  }

  function pushEditorUpdate(nextText: string, label: string) {
    setUndoStack((prev) => [...prev.slice(-24), editorText]);
    setRedoStack([]);
    setEditorText(nextText);
    setVersions((prev) => [
      { ts: new Date().toLocaleTimeString(), label, text: nextText },
      ...prev.slice(0, 14),
    ]);
  }

  function handleWritingTransform(action: WritingAction) {
    if (!editorText.trim()) return;
    const res = transformWritingLocally(editorText, action);
    setPreservedCitations(res.preservedCitations);
    pushEditorUpdate(res.text, action.replace('_', ' '));
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, editorText]);
    setEditorText(prev);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, editorText]);
    setEditorText(next);
  }

  async function handleSearchStudies() {
    if (!studyQuery.trim()) return;
    setSearchingStudies(true);
    setError(null);
    try {
      const results = await searchRelatedStudies(studyQuery);
      setStudies(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Related studies search failed.');
    } finally {
      setSearchingStudies(false);
    }
  }

  async function handleSaveStudyToLibrary(study: ExternalStudyReference) {
    if (!user) return;
    try {
      await createSubjectResource(user.id, {
        rule_id: null,
        subject_code: subjectCode || 'GENERAL',
        title: study.title,
        resource_type: 'study_material',
        url: study.sourceUrl,
        content: `${study.authors} (${study.publicationDate})\n\n${study.abstract}`,
      });
      await onResourcesChange();
      setNotice(`Saved "${study.title}" to your Subject Resources library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save study.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Consent Banner */}
      {!consented && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div>
            <strong>One-Time Processing Consent:</strong> Files uploaded here (PDF, DOCX, PPTX,
            Images) are processed locally/temporarily in your browser and never retained on a
            server.
          </div>
          <button
            type="button"
            onClick={() => {
              recordProcessingConsent(user.id);
              setConsented(true);
              setError(null);
            }}
            className="rounded-xl bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800 cursor-pointer shrink-0"
          >
            Acknowledge &amp; Continue
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reviewer' as ToolTab, label: 'Reviewer Builder (DOCX/PDF)', icon: FileText },
          { id: 'answer' as ToolTab, label: 'Answer Generator', icon: Sparkles },
          { id: 'editor' as ToolTab, label: 'Writing Editor', icon: PenTool },
          { id: 'studies' as ToolTab, label: 'Related Studies', icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition cursor-pointer ${
                tab === item.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: REVIEWER BUILDER */}
      {tab === 'reviewer' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-slate-900">Source-Based Reviewer Builder</h1>
              <p className="text-xs text-slate-500">
                Supports PDF, DOCX, PPTX, and Images. Exports in Times New Roman, 12 pt black body
                text, black bold headings, and centered cover page.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Study File
              <input
                type="file"
                accept=".pdf,.docx,.pptx,.png,.jpg,.jpeg,.webp,.txt,.md"
                onChange={(e) => void handleFileUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          {extractStatus && <p className="text-xs text-blue-700 font-medium">{extractStatus}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={reviewerTitle}
              onChange={(e) => setReviewerTitle(e.target.value)}
              placeholder="Reviewer Title (optional — placeholder used if blank)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="Subject Code (e.g., CS-112)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <textarea
            rows={7}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Extracted text appears here, or paste your lecture outline/definitions directly..."
            className="w-full rounded-xl border border-slate-300 p-3 text-xs font-mono"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleBuildReviewer}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Build Structured Reviewer
            </button>
            {reviewer && (
              <>
                <button
                  type="button"
                  onClick={() => void exportReviewerToDocx(reviewer)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export DOCX (Academic Style)
                </button>
                <button
                  type="button"
                  onClick={() => exportReviewerToPdf(reviewer)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export PDF
                </button>
              </>
            )}
          </div>

          {coverage && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                Coverage Check: {coverage.coveragePct}% ({coverage.coveredHeadings}/
                {coverage.totalSourceHeadings} detected headings covered)
              </div>
              {coverage.missingTopics.length > 0 && (
                <div className="text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Missing topics: {coverage.missingTopics.join(', ')}
                </div>
              )}
            </div>
          )}

          {reviewer && (
            <div className="rounded-xl border border-slate-200 p-5 space-y-4 bg-white">
              <div className="text-center border-b border-slate-100 pb-4">
                <div className="font-serif font-bold text-base text-black">{reviewer.title}</div>
                <div className="font-serif text-xs text-black mt-1">
                  {reviewer.subjectCode} • {reviewer.studentName}
                </div>
              </div>
              {reviewer.sections.map((sec, idx) => (
                <div key={idx} className="space-y-1.5 font-serif text-black">
                  <h2 className="font-bold text-sm">{sec.heading}</h2>
                  {sec.paragraphs.slice(0, 4).map((p, pIdx) => (
                    <p key={pIdx} className="text-xs leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ANSWER GENERATOR */}
      {tab === 'answer' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Academic Answer Generator</h1>
            <p className="text-xs text-slate-500">
              Clearly separates uploaded course material from external supplemental info. Built to
              support comprehension, not plagiarism.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {[
              { id: 'source_based' as AnswerMode, label: '1. Source-based' },
              { id: 'source_plus_explanation' as AnswerMode, label: '2. Source + Explanation' },
              { id: 'research_assisted' as AnswerMode, label: '3. Research-assisted + Citations' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAnswerMode(m.id)}
                className={`rounded-xl border px-3 py-2 font-semibold cursor-pointer ${
                  answerMode === m.id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a study question..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleGenerateAnswer()}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Generate
            </button>
          </div>

          {answer && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">Direct Answer</div>
                <p className="text-slate-700 mt-1">{answer.directAnswer}</p>
              </div>
              {answer.explanation && (
                <div>
                  <div className="font-bold text-slate-900">Explanation</div>
                  <p className="text-slate-700 mt-1">{answer.explanation}</p>
                </div>
              )}
              {answer.steps.length > 0 && (
                <div>
                  <div className="font-bold text-slate-900">Study Steps</div>
                  <ul className="list-disc pl-5 text-slate-700 mt-1 space-y-0.5">
                    {answer.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {answer.citations.length > 0 && (
                <div>
                  <div className="font-bold text-slate-900">Supporting Sources</div>
                  <ul className="mt-1 space-y-1">
                    {answer.citations.map((c, i) => (
                      <li key={i} className="text-blue-700">
                        {c.url ? (
                          <a href={c.url} target="_blank" rel="noreferrer" className="hover:underline">
                            {c.label}
                          </a>
                        ) : (
                          c.label
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800">
                {answer.requiresVerification.join(' ')}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SHARED WRITING EDITOR */}
      {tab === 'editor' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-slate-900">Shared Writing Editor</h1>
              <p className="text-xs text-slate-500">
                Improves clarity, grammar, and tone while preserving technical terms and citations.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">
                Words: {countWords(editorText)}
              </span>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                title="Undo"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                title="Redo"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { id: 'clarity' as WritingAction, label: 'Improve Clarity' },
              { id: 'grammar' as WritingAction, label: 'Fix Grammar' },
              { id: 'rephrase' as WritingAction, label: 'Rephrase' },
              { id: 'tone_academic' as WritingAction, label: 'Academic Tone' },
              { id: 'tone_concise' as WritingAction, label: 'Concise Tone' },
            ].map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => handleWritingTransform(act.id)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {act.label}
              </button>
            ))}
          </div>

          <textarea
            rows={8}
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            placeholder="Write or paste your paragraph here (e.g., including citations like (Smith, 2024) or [1])..."
            className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-relaxed"
          />

          {preservedCitations.length > 0 && (
            <div className="text-[11px] text-emerald-700">
              Preserved citations: {preservedCitations.join(', ')}
            </div>
          )}

          {versions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Version History ({versions.length})
              </div>
              {versions.slice(0, 5).map((v, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-slate-600">
                    {v.ts} — {v.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditorText(v.text)}
                    className="text-blue-600 font-semibold hover:underline cursor-pointer"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: RELATED STUDIES */}
      {tab === 'studies' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Related Studies &amp; Resource Browser
            </h1>
            <p className="text-xs text-slate-500">
              Powered by OpenAlex open metadata. Displays titles, authors, dates, abstract
              summaries, and source links without reproducing full copyrighted papers.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={studyQuery}
              onChange={(e) => setStudyQuery(e.target.value)}
              placeholder="Search academic topics (e.g., software engineering requirements)..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={searchingStudies}
              onClick={() => void handleSearchStudies()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              {searchingStudies ? 'Searching...' : 'Search'}
            </button>
          </div>

          <div className="space-y-3">
            {studies.map((s, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-slate-200 p-4 text-xs space-y-2"
              >
                <div className="font-bold text-slate-900">{s.title}</div>
                <div className="text-slate-500">
                  {s.authors} • {s.publicationDate}
                </div>
                <p className="text-slate-700">{s.abstract}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={s.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                  >
                    Open Source
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleSaveStudyToLibrary(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save to Library
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
