import type { KnowledgeCategory, KnowledgeDoc } from '@virtual-office/shared-types';
import {
  Badge,
  Button,
  CategoryTabs,
  EmptyState,
  MarkdownContent,
  SectionHeader,
  SelectField,
  StatusBanner,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import {
  BookOpen,
  Compass,
  Copy,
  Edit3,
  FileText,
  Layers,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { STAFF_SUMMARY, useHqStore } from '@virtual-office/hq-state';
import { LiveWorkGraphPanel } from './LiveWorkGraphPanel.js';

const CATEGORY_OPTIONS: Array<{
  id: KnowledgeCategory | 'all';
  label: string;
  icon: ReactNode;
}> = [
  { id: 'all', label: 'All Docs', icon: <Layers className="h-4 w-4" /> },
  { id: 'playbooks', label: 'Playbooks', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'architecture', label: 'Architecture', icon: <Compass className="h-4 w-4" /> },
  { id: 'decisions', label: 'Decisions', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'brand_voice', label: 'Brand & Voice', icon: <MessageSquare className="h-4 w-4" /> },
  { id: 'runbooks', label: 'Runbooks', icon: <Wrench className="h-4 w-4" /> },
  { id: 'meeting_notes', label: 'Notes', icon: <FileText className="h-4 w-4" /> },
];

const SERVICE_OPTIONS = [
  { id: 'code-runner-worker', label: 'Claude · code-runner-worker' },
  { id: 'vcs-bitbucket-mcp', label: 'Aria · vcs-bitbucket-mcp' },
  { id: 'telegram-hub', label: 'Kai · telegram-hub' },
  { id: 'comms-bridge', label: 'Mina · comms-bridge' },
  { id: 'media-worker', label: 'Leo · media-worker' },
  { id: 'knowledge-hub', label: 'Sage · knowledge-hub' },
];

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={i}
          className="rounded bg-[#F2F2F2] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#222222]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={i} className="font-semibold text-[#222222]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function MarkdownArticle({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-3 overflow-auto rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] p-3.5 font-mono text-xs text-[#222222]"
        >
          {codeLines.join('\n')}
        </pre>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h3
          key={`h1-${i}`}
          className="vo-display mt-4 mb-2 text-lg font-bold text-[#222222] first:mt-0"
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </h3>,
      );
    } else if (trimmed.startsWith('## ')) {
      blocks.push(
        <h4
          key={`h2-${i}`}
          className="vo-display mt-4 mb-1.5 text-sm font-bold text-[#222222]"
        >
          {renderInlineMarkdown(trimmed.slice(3))}
        </h4>,
      );
    } else if (trimmed.startsWith('- ') || /^\d+\.\s/.test(trimmed)) {
      const listItems: string[] = [];
      while (
        i < lines.length &&
        ((lines[i] ?? '').trim().startsWith('- ') ||
          /^\d+\.\s/.test((lines[i] ?? '').trim()))
      ) {
        listItems.push(
          (lines[i] ?? '').trim().replace(/^(- |\d+\.\s)/, ''),
        );
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[#484848]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      continue;
    } else if (trimmed.length > 0) {
      blocks.push(
        <p key={`p-${i}`} className="my-2 text-sm leading-relaxed text-[#484848]">
          {renderInlineMarkdown(trimmed)}
        </p>,
      );
    }

    i += 1;
  }

  return <div>{blocks}</div>;
}

export function KnowledgeHubView() {
  const {
    envState,
    knowledgeDocs,
    selectedDocId,
    setSelectedDocId,
    ragResult,
    ragLoading,
    uploadingDoc,
    fetchKnowledge,
    createKnowledgeDoc,
    uploadKnowledgeFile,
    runRagSearch,
    clearRagSearch,
    updateKnowledgeDoc,
    deleteKnowledgeDoc,
    consultKnowledgeDoc,
    simulateAgentTask,
    setActiveView,
    khConnected,
    khBrief,
  } = useHqStore();

  const [subTab, setSubTab] = useState<'live' | 'docs'>('live');

  const jiraBaseUrl = envState?.values['JIRA_URL']?.trim() || undefined;

  const [categoryFilter, setCategoryFilter] = useState<
    KnowledgeCategory | 'all'
  >('all');
  const [search, setSearch] = useState('');
  const [ragQuery, setRagQuery] = useState('');
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadCategory, setUploadCategory] =
    useState<KnowledgeCategory>('playbooks');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'read' | 'create' | 'edit'>('read');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Editor form state
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] =
    useState<KnowledgeCategory>('playbooks');
  const [formSummary, setFormSummary] = useState('');
  const [formContentMd, setFormContentMd] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formServices, setFormServices] = useState<string[]>([]);
  const [formPinned, setFormPinned] = useState(false);

  useEffect(() => {
    if (knowledgeDocs.length === 0) {
      void fetchKnowledge();
    }
  }, [knowledgeDocs.length, fetchKnowledge]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return knowledgeDocs.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.contentMd.toLowerCase().includes(q) ||
        doc.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [knowledgeDocs, categoryFilter, search]);

  const selectedDoc: KnowledgeDoc | null =
    filteredDocs.find((d) => d.id === selectedDocId) ??
    knowledgeDocs.find((d) => d.id === selectedDocId) ??
    filteredDocs[0] ??
    null;

  const totalConsultations = useMemo(
    () => knowledgeDocs.reduce((acc, d) => acc + d.usageCount, 0),
    [knowledgeDocs],
  );

  const openCreateForm = () => {
    setFormTitle('');
    setFormCategory('playbooks');
    setFormSummary('');
    setFormContentMd('# Title\n\nWrite team conventions, architecture decisions, or SOP steps here...');
    setFormTags('playbook');
    setFormServices(['code-runner-worker']);
    setFormPinned(false);
    setMode('create');
    setFeedback(null);
  };

  const openEditForm = (doc: KnowledgeDoc) => {
    setFormTitle(doc.title);
    setFormCategory(doc.category);
    setFormSummary(doc.summary);
    setFormContentMd(doc.contentMd);
    setFormTags(doc.tags.join(', '));
    setFormServices(doc.linkedServices);
    setFormPinned(doc.pinned);
    setMode('edit');
    setFeedback(null);
  };

  const handleSaveForm = async () => {
    const tags = formTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!formTitle.trim() || !formSummary.trim() || !formContentMd.trim()) {
      setFeedback('Title, summary, and Markdown content are required.');
      return;
    }

    if (mode === 'create') {
      const created = await createKnowledgeDoc({
        title: formTitle.trim(),
        category: formCategory,
        summary: formSummary.trim(),
        contentMd: formContentMd,
        tags,
        linkedServices: formServices,
        pinned: formPinned,
      });
      if (created) {
        setMode('read');
        setFeedback(`Created "${created.title}".`);
      }
    } else if (mode === 'edit' && selectedDoc) {
      const updated = await updateKnowledgeDoc(selectedDoc.id, {
        title: formTitle.trim(),
        category: formCategory,
        summary: formSummary.trim(),
        contentMd: formContentMd,
        tags,
        linkedServices: formServices,
        pinned: formPinned,
      });
      if (updated) {
        setMode('read');
        setFeedback(`Updated "${updated.title}".`);
      }
    }
  };

  const toggleService = (svc: string) => {
    setFormServices((prev) =>
      prev.includes(svc) ? prev.filter((item) => item !== svc) : [...prev, svc],
    );
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    setFeedback(null);
    let count = 0;
    for (const file of Array.from(files)) {
      const doc = await uploadKnowledgeFile(file, { category: uploadCategory });
      if (doc) {
        count += 1;
      }
    }
    if (count > 0) {
      setShowUploadZone(false);
      setMode('read');
      setFeedback(
        `Ingested ${count} document(s) and indexed chunks into Hybrid SQLite FTS5 + Vector RAG.`,
      );
    }
  };

  const totalChunks = useMemo(
    () => knowledgeDocs.reduce((acc, d) => acc + (d.chunkCount ?? 0), 0),
    [knowledgeDocs],
  );

  return (
    <div className="vo-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#DDDDDD] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setSubTab('live')}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              subTab === 'live'
                ? 'bg-[#222222] text-white'
                : 'text-[#484848] hover:bg-[#F7F7F7]'
            }`}
          >
            Live Work Graph (localhost:4810)
            {khConnected && khBrief ? ` · ${khBrief.clusters.length}` : ''}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('docs')}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              subTab === 'docs'
                ? 'bg-[#222222] text-white'
                : 'text-[#484848] hover:bg-[#F7F7F7]'
            }`}
          >
            Playbooks &amp; RAG Docs · {knowledgeDocs.length}
          </button>
        </div>
      </div>

      {subTab === 'live' ? (
        <LiveWorkGraphPanel />
      ) : (
        <>
          {/* Header Card + Hybrid RAG Search */}
      <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vo-display text-2xl font-bold text-[#222222]">
                Knowledge Hub &amp; Hybrid RAG
              </h1>
              <Badge tone="brand" dot>
                {knowledgeDocs.length} Docs · {totalChunks} Chunks
              </Badge>
              <Badge tone="neutral">
                {totalConsultations} Agent Consultations
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[#6A6A6A]">
              Upload PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx),
              Markdown, CSV, HTML, or code, automatically chunked &amp; indexed
              for local FTS5 BM25 + Vector RRF retrieval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="subtle"
              size="md"
              pill
              leftIcon={<UploadCloud className="h-4 w-4 text-[#FF385C]" />}
              onClick={() => setShowUploadZone((prev) => !prev)}
            >
              Upload Any Doc
            </Button>
            <Button
              variant="brand"
              size="md"
              pill
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCreateForm}
            >
              New Playbook
            </Button>
          </div>
        </div>

        {/* Hybrid RAG Retrieval Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runRagSearch(ragQuery, { category: categoryFilter });
          }}
          className="flex flex-wrap items-center gap-2.5 border-t border-[#EBEBEB] pt-4"
        >
          <div className="min-w-[260px] flex-1">
            <TextField
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              placeholder='Ask Hybrid RAG across all uploaded docs (e.g. "What requires human approval?")'
              leftIcon={<Sparkles className="h-4 w-4 text-[#FF385C]" />}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            pill
            loading={ragLoading}
            leftIcon={<Search className="h-3.5 w-3.5" />}
          >
            RAG Retrieve
          </Button>
          {ragResult ? (
            <Button
              variant="subtle"
              size="md"
              pill
              onClick={() => {
                clearRagSearch();
                setRagQuery('');
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>
      </SurfaceCard>

      {/* Multi-Format Drag-and-Drop Upload Drawer */}
      {showUploadZone ? (
        <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeader
              title="Ingest Any Document into RAG"
              subtitle="Supports .pdf, .docx, .pptx, .xlsx, .md, .txt, .csv, .html, .json, .yaml, and source code (up to 15 MB)."
            />
            <div className="flex items-center gap-2">
              <SelectField
                value={uploadCategory}
                onChange={(e) =>
                  setUploadCategory(e.target.value as KnowledgeCategory)
                }
                options={[
                  { value: 'playbooks', label: 'Category: Playbooks' },
                  { value: 'architecture', label: 'Category: Architecture' },
                  { value: 'decisions', label: 'Category: Decisions' },
                  { value: 'brand_voice', label: 'Category: Brand & Voice' },
                  { value: 'runbooks', label: 'Category: Runbooks' },
                  { value: 'meeting_notes', label: 'Category: Notes' },
                ]}
              />
              <button
                type="button"
                onClick={() => setShowUploadZone(false)}
                className="cursor-pointer rounded-full p-1.5 text-[#6A6A6A] hover:bg-[#F7F7F7] hover:text-[#222222]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragActive
                ? 'border-[#FF385C] bg-[#FFF1F3]'
                : 'border-[#DDDDDD] bg-[#FAFAFA] hover:border-[#222222]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.xlsx,.md,.markdown,.txt,.csv,.html,.htm,.json,.yaml,.yml,.ts,.tsx,.js,.jsx,.py,.go,.rs,.sql"
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
            <UploadCloud className="h-8 w-8 text-[#FF385C]" />
            <p className="vo-display mt-3 text-sm font-semibold text-[#222222]">
              {uploadingDoc
                ? 'Extracting text, chunking & indexing embeddings...'
                : 'Drop PDF, Word, Excel, PowerPoint, or text files here'}
            </p>
            <p className="mt-1 text-xs text-[#6A6A6A]">
              Or click to browse local files, stored in{' '}
              <code>data/knowledge-files/</code> and indexed locally.
            </p>
          </div>
        </SurfaceCard>
      ) : null}

      {/* Hybrid RAG Search Results Panel */}
      {ragResult ? (
        <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="vo-display text-base font-bold text-[#222222]">
                  RAG Retrieved Chunks ({ragResult.hits.length})
                </h2>
                <Badge tone="brand">{ragResult.engine}</Badge>
                <Badge tone="neutral">
                  {ragResult.totalChunksIndexed} chunks searched
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[#6A6A6A]">
                Query: &ldquo;{ragResult.query}&rdquo;
              </p>
            </div>

            <Button
              variant="subtle"
              size="sm"
              pill
              leftIcon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => {
                void navigator.clipboard?.writeText(ragResult.assembledContext);
                setFeedback('Copied grounded RAG context to clipboard.');
              }}
            >
              Copy Grounded Context
            </Button>
          </div>

          {ragResult.hits.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No matching chunks found"
              description="Try broader keywords or upload the relevant document above."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {ragResult.hits.map((hit, idx) => (
                <SurfaceCard key={hit.chunkId} elevation="flat" padding="md" className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="brand">
                        #{idx + 1} · {Math.round(hit.score * 100)}%
                      </Badge>
                      <Badge tone={hit.bm25Matched ? 'success' : 'info'}>
                        {hit.bm25Matched ? 'BM25 + Vector' : 'Vector'}
                      </Badge>
                      <Badge tone="neutral">{hit.sourceType.toUpperCase()}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDocId(hit.docId);
                        setMode('read');
                      }}
                      className="cursor-pointer text-xs font-semibold text-[#222222] underline underline-offset-2"
                    >
                      Open Doc
                    </button>
                  </div>

                  <p className="text-xs font-bold text-[#222222]">
                    {hit.docTitle}
                    {hit.heading ? (
                      <span className="font-normal text-[#6A6A6A]">
                        {' '}
                        · {hit.heading}
                      </span>
                    ) : null}
                  </p>
                  <p className="line-clamp-4 text-xs leading-relaxed text-[#484848]">
                    {hit.content}
                  </p>
                </SurfaceCard>
              ))}
            </div>
          )}
        </SurfaceCard>
      ) : null}

      {feedback ? (
        <StatusBanner tone="success">{feedback}</StatusBanner>
      ) : null}

      {/* Category Filter + Search */}
      <SurfaceCard elevation="subtle" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <CategoryTabs
              activeId={categoryFilter}
              onChange={(id) => {
                setCategoryFilter(id as KnowledgeCategory | 'all');
                setMode('read');
              }}
              items={CATEGORY_OPTIONS.map((opt) => ({
                id: opt.id,
                label: opt.label,
                icon: opt.icon,
                count:
                  opt.id === 'all'
                    ? knowledgeDocs.length
                    : knowledgeDocs.filter((d) => d.category === opt.id).length,
              }))}
            />
          </div>

          <div className="w-full sm:w-72">
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search playbooks, tags, SOPs..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
          </div>
        </div>
      </SurfaceCard>

      {/* Asymmetric 5 / 7 Library Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left List */}
        <div className="space-y-3 lg:col-span-5">
          {filteredDocs.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No matching knowledge docs"
              description="Create a new playbook or clear your search filter."
              action={
                <Button variant="brand" size="sm" onClick={openCreateForm}>
                  Create Playbook
                </Button>
              }
            />
          ) : (
            filteredDocs.map((doc) => {
              const isSelected = selectedDoc?.id === doc.id && mode === 'read';
              return (
                <SurfaceCard
                  key={doc.id}
                  elevation="flat"
                  padding="md"
                  interactive
                  selected={isSelected}
                  onClick={() => {
                    setSelectedDocId(doc.id);
                    setMode('read');
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {doc.pinned ? (
                        <Pin className="h-3.5 w-3.5 text-[#FF385C]" />
                      ) : null}
                      <Badge tone="neutral">{doc.category.replace('_', ' ')}</Badge>
                      <Badge tone="info">{doc.sourceType.toUpperCase()}</Badge>
                    </div>
                    <span className="font-mono text-[11px] text-[#717171]">
                      {doc.chunkCount} chunks · {doc.usageCount} reads
                    </span>
                  </div>

                  <h3 className="vo-display mt-2 text-sm font-bold text-[#222222]">
                    {doc.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6A6A6A]">
                    {doc.summary}
                  </p>

                  {doc.linkedServices.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EBEBEB] pt-2.5">
                      {doc.linkedServices.map((svc) => (
                        <span
                          key={svc}
                          className="rounded-full bg-[#F7F7F7] px-2 py-0.5 font-mono text-[10px] font-medium text-[#6A6A6A]"
                        >
                          {svc}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </SurfaceCard>
              );
            })
          )}
        </div>

        {/* Right Reader / Editor */}
        <div className="lg:col-span-7">
          {mode === 'create' || mode === 'edit' ? (
            <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
              <SectionHeader
                title={mode === 'create' ? 'New Knowledge Playbook' : 'Edit Playbook'}
                subtitle="Saved directly to SQLite knowledge_docs."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  label="Title"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Bitbucket PR Review Checklist"
                />
                <SelectField
                  label="Category"
                  value={formCategory}
                  onChange={(e) =>
                    setFormCategory(e.target.value as KnowledgeCategory)
                  }
                  options={[
                    { value: 'playbooks', label: 'Playbooks' },
                    { value: 'architecture', label: 'Architecture' },
                    { value: 'decisions', label: 'Decisions' },
                    { value: 'brand_voice', label: 'Brand & Voice' },
                    { value: 'runbooks', label: 'Runbooks' },
                    { value: 'meeting_notes', label: 'Meeting Notes' },
                  ]}
                />
              </div>

              <TextField
                label="Short Summary"
                value={formSummary}
                onChange={(e) => setFormSummary(e.target.value)}
                placeholder="One-sentence overview shown on cards..."
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#222222]">
                  Linked Virtual Office Agents / Services
                </label>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_OPTIONS.map((svc) => {
                    const active = formServices.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => toggleService(svc.id)}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-[#222222] bg-[#222222] text-white'
                            : 'border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
                        }`}
                      >
                        {svc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#222222]">
                  Markdown Content
                </label>
                <textarea
                  rows={10}
                  value={formContentMd}
                  onChange={(e) => setFormContentMd(e.target.value)}
                  className="w-full rounded-xl border border-[#B0B0B0] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#222222] focus:border-[#222222] focus:outline-none focus:ring-2 focus:ring-[#222222]/10"
                />
              </div>

              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <TextField
                  label="Tags (comma-separated)"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="hitl, architecture, bitbucket"
                />
                <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#222222]">
                  <input
                    type="checkbox"
                    checked={formPinned}
                    onChange={(e) => setFormPinned(e.target.checked)}
                    className="h-4 w-4 accent-[#FF385C]"
                  />
                  Pin to top of Knowledge Hub
                </label>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[#EBEBEB] pt-4">
                <Button variant="subtle" onClick={() => setMode('read')}>
                  Cancel
                </Button>
                <Button variant="brand" onClick={() => void handleSaveForm()}>
                  Save Playbook
                </Button>
              </div>
            </SurfaceCard>
          ) : selectedDoc ? (
            <SurfaceCard elevation="floating" padding="lg" className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBEBEB] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">
                      {selectedDoc.category.replace('_', ' ')}
                    </Badge>
                    {selectedDoc.pinned ? (
                      <Badge tone="warning" dot>
                        Pinned
                      </Badge>
                    ) : null}
                    <span className="font-mono text-[11px] text-[#717171]">
                      by {selectedDoc.author} · {selectedDoc.usageCount} agent reads
                    </span>
                  </div>
                  <h2 className="vo-display mt-2 text-xl font-bold text-[#222222]">
                    {selectedDoc.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#6A6A6A]">
                    {selectedDoc.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    leftIcon={<Pin className="h-3.5 w-3.5" />}
                    onClick={() =>
                      void updateKnowledgeDoc(selectedDoc.id, {
                        pinned: !selectedDoc.pinned,
                      })
                    }
                  >
                    {selectedDoc.pinned ? 'Unpin' : 'Pin'}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEditForm(selectedDoc)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    pill
                    onClick={() => {
                      void deleteKnowledgeDoc(selectedDoc.id).then((ok) => {
                        if (ok) {
                          setFeedback(`Deleted "${selectedDoc.title}".`);
                        }
                      });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#C13515]" />
                  </Button>
                </div>
              </div>

              <MarkdownContent
                content={selectedDoc.contentMd}
                format="auto"
                jiraBaseUrl={jiraBaseUrl}
              />

              {/* Agent Consultation Dispatch Bar */}
              <SurfaceCard elevation="tinted" padding="md" className="space-y-2.5">
                <p className="text-xs font-semibold text-[#222222]">
                  Send an Agent to Consult This Doc in the 3D Library
                </p>
                <div className="flex flex-wrap gap-2">
                  {STAFF_SUMMARY.map((persona) => (
                    <Button
                      key={persona.id}
                      variant="subtle"
                      size="sm"
                      pill
                      onClick={() => {
                        void consultKnowledgeDoc(
                          selectedDoc.id,
                          persona.displayName,
                        );
                        void simulateAgentTask({
                          agentName: persona.id,
                          serviceName: persona.serviceName,
                          taskTitle: `Consult: ${selectedDoc.title}`,
                          status: 'running',
                        });
                        setActiveView('office');
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: persona.shirtColor }}
                      />
                      {persona.displayName}
                    </Button>
                  ))}
                </div>
              </SurfaceCard>
            </SurfaceCard>
          ) : (
            <SurfaceCard elevation="floating" padding="lg">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="Select a playbook to read"
                description="Choose any knowledge document on the left or create a new one."
              />
            </SurfaceCard>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
