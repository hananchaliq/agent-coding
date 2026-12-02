'use client';

import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Sparkles,
} from 'lucide-react';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import type { NavbarUser } from '@/components/layout/Navbar';
import { ProjectTopbar } from '@/components/project/ProjectTopbar';
import { QuestionStepperCard } from '@/components/project/QuestionStepperCard';
import { AnswersSummaryCard } from '@/components/project/AnswersSummaryCard';
import { InlineTemplateCard } from '@/components/project/InlineTemplateCard';
import { SkillSelectorModal } from '@/components/project/SkillSelectorModal';
import { ArtifactWorkspace } from '@/components/artifacts/ArtifactWorkspace';
import { AutoResizeTextarea } from '@/components/ui/AutoResizeTextarea';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import type {
  AgentSkill,
  ArtifactType,
  Message,
  Project,
  ProjectArtifact,
  StepperAnswer,
  TemplateItem,
} from '@/types/database';

interface ProjectWorkspaceClientProps {
  user: NavbarUser;
  initialProject: Project;
  initialProjects: Project[];
  initialTemplate: TemplateItem | null;
  initialMessages: Message[];
  initialArtifacts: ProjectArtifact[];
  allSkills: AgentSkill[];
  artifactPanel?: React.ReactNode;
  onArtifactsUpdated?: (artifacts: ProjectArtifact[]) => void;
}

export function ProjectWorkspaceClient({
  user,
  initialProject,
  initialProjects,
  initialTemplate,
  initialMessages,
  initialArtifacts,
  allSkills,
}: ProjectWorkspaceClientProps) {
  const { showToast } = useToast();

  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState<Project[]>(initialProjects);
  const [project, setProject] = React.useState<Project>(initialProject);
  const [template, setTemplate] = React.useState<TemplateItem | null>(
    initialTemplate
  );
  const [messages, setMessages] = React.useState<Message[]>(initialMessages);
  const [artifacts, setArtifacts] =
    React.useState<ProjectArtifact[]>(initialArtifacts);
  const [activeView, setActiveView] = React.useState<'chat' | 'artifacts'>(
    initialArtifacts.length > 0 ? 'artifacts' : 'chat'
  );
  const [skillModalOpen, setSkillModalOpen] = React.useState(false);

  const [streamingText, setStreamingText] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [generatingArtifacts, setGeneratingArtifacts] = React.useState(false);
  const [artifactProgress, setArtifactProgress] = React.useState<string>('');
  const [chatInput, setChatInput] = React.useState('');
  const [listening, setListening] = React.useState(false);

  const chatEndRef = React.useRef<HTMLDivElement>(null);
  const initCalledRef = React.useRef(false);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const readSSE = React.useCallback(
    async (
      response: Response,
      onEvent: (ev: Record<string, unknown>) => void
    ) => {
      if (!response.body) throw new Error('Stream tidak tersedia');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr) as Record<string, unknown>;
            onEvent(ev);
          } catch {
            // Abaikan potongan JSON tidak lengkap
          }
        }
      }
    },
    []
  );

  // Jika proyek baru saja dibuat (hanya ada 1 pesan user), jalankan init fase 1 otomatis
  React.useEffect(() => {
    if (initCalledRef.current) return;
    const hasAssistant = messages.some((m) => m.role === 'assistant');
    if (!hasAssistant && messages.length > 0) {
      initCalledRef.current = true;
      (async () => {
        setBusy(true);
        setStreamingText('');
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectId: project.id,
              action: 'init',
            }),
          });
          if (!res.ok) throw new Error('Gagal memulai klarifikasi AI');
          await readSSE(res, (ev) => {
            if (ev.type === 'chunk' && typeof ev.text === 'string') {
              setStreamingText((prev) => prev + ev.text);
            } else if (ev.type === 'done' && ev.message) {
              setMessages((prev) => [...prev, ev.message as Message]);
              setStreamingText('');
            } else if (ev.type === 'error' && typeof ev.message === 'string') {
              showToast(ev.message, 'error');
            }
          });
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Gagal memuat pertanyaan AI',
            'error'
          );
        } finally {
          setBusy(false);
          setStreamingText('');
        }
      })();
    }
  }, [messages, project.id, readSSE, showToast]);

  async function handleStepperComplete(answers: StepperAnswer[]) {
    setBusy(true);
    setStreamingText('');
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          action: 'answer_stepper',
          stepperAnswers: answers,
        }),
      });
      if (!res.ok) throw new Error('Gagal mengirim jawaban klarifikasi');

      await readSSE(res, (ev) => {
        if (ev.type === 'chunk' && typeof ev.text === 'string') {
          setStreamingText((prev) => prev + ev.text);
        } else if (ev.type === 'done') {
          const added: Message[] = [];
          if (ev.userMessage) added.push(ev.userMessage as Message);
          if (ev.message) added.push(ev.message as Message);
          if (added.length > 0) {
            setMessages((prev) => [...prev, ...added]);
          }
          if (Array.isArray(ev.autoSkillIds) && ev.autoSkillIds.length > 0) {
            setProject((prev) => ({
              ...prev,
              selected_skill_ids: ev.autoSkillIds as string[],
            }));
          }
          setStreamingText('');
        } else if (ev.type === 'error' && typeof ev.message === 'string') {
          showToast(ev.message, 'error');
        }
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses jawaban',
        'error'
      );
    } finally {
      setBusy(false);
      setStreamingText('');
    }
  }

  async function handleConfirmTemplate(slug: string | null) {
    setBusy(true);
    setStreamingText('');
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          action: 'confirm_template',
          templateSlug: slug,
          selectedSkillIds: project.selected_skill_ids,
        }),
      });
      if (!res.ok) throw new Error('Gagal mengonfirmasi template');

      await readSSE(res, (ev) => {
        if (ev.type === 'chunk' && typeof ev.text === 'string') {
          setStreamingText((prev) => prev + ev.text);
        } else if (ev.type === 'done') {
          if (ev.message) {
            setMessages((prev) => [...prev, ev.message as Message]);
          }
          if ('template' in ev) {
            const tpl = (ev.template as TemplateItem | null) ?? null;
            setTemplate(tpl);
            setProject((prev) => ({
              ...prev,
              template_id: tpl?.id ?? null,
            }));
          }
          setStreamingText('');
        } else if (ev.type === 'error' && typeof ev.message === 'string') {
          showToast(ev.message, 'error');
        }
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengonfirmasi template',
        'error'
      );
    } finally {
      setBusy(false);
      setStreamingText('');
    }
  }

  async function handleGenerateAllArtifacts() {
    const steps: Array<{ type: ArtifactType; label: string }> = [
      { type: 'prd', label: '1/6 Menyusun PRD...' },
      { type: 'db_schema', label: '2/6 Merancang Schema DB & ERD...' },
      { type: 'logic_flow', label: '3/6 Menyusun Alur Logic & API...' },
      { type: 'ui_design', label: '4/6 Merancang Desain UI...' },
      { type: 'tasks', label: '5/6 Menyusun Daftar Task...' },
      { type: 'master_prompt', label: '6/6 Menyusun Master Prompt Induk...' },
    ];

    setGeneratingArtifacts(true);
    setActiveView('artifacts');
    const failedSteps: string[] = [];

    const runOneStep = async (type: ArtifactType) => {
      const res = await fetch(`/api/projects/${project.id}/artifacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_one', type }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || `Gagal menyusun ${type}`);
      }

      await readSSE(res, (ev) => {
        if (ev.type === 'artifact' && ev.artifact) {
          const art = ev.artifact as ProjectArtifact;
          setArtifacts((prev) => {
            const rest = prev.filter((a) => a.type !== art.type);
            return [...rest, art];
          });
        } else if (ev.type === 'error' && typeof ev.message === 'string') {
          throw new Error(ev.message);
        }
      });
    };

    try {
      for (const step of steps) {
        setArtifactProgress(step.label);
        let ok = false;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            await runOneStep(step.type);
            ok = true;
            break;
          } catch {
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 800));
            }
          }
        }
        if (!ok) {
          failedSteps.push(step.type);
        }
      }

      if (failedSteps.length === 0) {
        showToast('Semua 6 artefak berhasil dibuat', 'success');
      } else {
        showToast(
          `${6 - failedSteps.length}/6 artefak selesai. Tab gagal (${failedSteps.join(', ')}) dapat di-regenerate.`,
          'error'
        );
      }
    } finally {
      setGeneratingArtifacts(false);
      setArtifactProgress('');
    }
  }

  async function handleRegenerateOne(type: ArtifactType) {
    setGeneratingArtifacts(true);
    setArtifactProgress(`Memperbarui ${type}...`);
    try {
      const res = await fetch(`/api/projects/${project.id}/artifacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_one', type }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || 'Gagal memperbarui artefak');
      }

      await readSSE(res, (ev) => {
        if (ev.type === 'progress' && typeof ev.label === 'string') {
          setArtifactProgress(ev.label);
        } else if (ev.type === 'artifact' && ev.artifact) {
          const art = ev.artifact as ProjectArtifact;
          setArtifacts((prev) => {
            const rest = prev.filter((a) => a.type !== art.type);
            return [...rest, art];
          });
        } else if (ev.type === 'done') {
          showToast('Tab artefak berhasil diperbarui', 'success');
        } else if (ev.type === 'error' && typeof ev.message === 'string') {
          showToast(ev.message, 'error');
        }
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memperbarui artefak',
        'error'
      );
    } finally {
      setGeneratingArtifacts(false);
      setArtifactProgress('');
    }
  }

  async function handleSendMessage(e?: React.FormEvent) {
    e?.preventDefault();
    const text = chatInput.trim();
    if (!text || busy) return;

    setChatInput('');
    setBusy(true);
    setStreamingText('');

    const tempUser: Message = {
      id: `temp-${Date.now()}`,
      project_id: project.id,
      role: 'user',
      content: text,
      metadata: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUser]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          action: 'message',
          content: text,
        }),
      });
      if (!res.ok) throw new Error('Gagal mengirim pesan');

      await readSSE(res, (ev) => {
        if (ev.type === 'chunk' && typeof ev.text === 'string') {
          setStreamingText((prev) => prev + ev.text);
        } else if (ev.type === 'done') {
          setMessages((prev) => {
            const withoutTemp = prev.filter((m) => m.id !== tempUser.id);
            const next = [...withoutTemp];
            if (ev.userMessage) next.push(ev.userMessage as Message);
            if (ev.message) next.push(ev.message as Message);
            return next;
          });
          setStreamingText('');
        } else if (ev.type === 'error' && typeof ev.message === 'string') {
          showToast(ev.message, 'error');
        }
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghubungi AI',
        'error'
      );
    } finally {
      setBusy(false);
      setStreamingText('');
    }
  }

  async function handleRenameProject(title: string) {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      setProject((p) => ({ ...p, title }));
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? { ...p, title } : p))
      );
      showToast('Judul proyek diperbarui', 'success');
    }
  }

  async function handleDetachTemplate() {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_id: null }),
    });
    if (res.ok) {
      setTemplate(null);
      setProject((p) => ({ ...p, template_id: null }));
      showToast('Template dilepas dari proyek', 'info');
    }
  }

  async function handleSaveSkills(nextIds: string[]) {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selected_skill_ids: nextIds }),
    });
    if (res.ok) {
      setProject((p) => ({ ...p, selected_skill_ids: nextIds }));
      showToast(`${nextIds.length} skill aktif diperbarui`, 'success');
    } else {
      showToast('Gagal menyimpan skill aktif', 'error');
    }
  }

  function handleToggleInlineSkill(skillId: string) {
    const exists = project.selected_skill_ids.includes(skillId);
    const nextIds = exists
      ? project.selected_skill_ids.filter((id) => id !== skillId)
      : [...project.selected_skill_ids, skillId];
    handleSaveSkills(nextIds);
  }

  const stepperAnswered = messages.some(
    (m) => Array.isArray(m.metadata?.answers_summary) && m.metadata.answers_summary.length > 0
  );

  return (
    <div className="min-h-screen flex bg-[#0A1128] text-[#F8FAFC]">
      <WorkspaceSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        projects={projects}
        onProjectsChange={setProjects}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <ProjectTopbar
          project={project}
          template={template}
          activeSkillsCount={project.selected_skill_ids.length}
          activeView={activeView}
          artifactsCount={artifacts.length}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onRenameProject={handleRenameProject}
          onDetachTemplate={handleDetachTemplate}
          onOpenSkillSelector={() => setSkillModalOpen(true)}
          onSwitchView={setActiveView}
        />

        {/* Banner progres generate artefak */}
        {generatingArtifacts && (
          <div className="bg-[#151E3D] border-b border-[#F95E1B]/40 px-4 py-2.5 flex items-center justify-center gap-2.5 text-xs text-[#FDBA74]">
            <Loader2 className="h-4 w-4 animate-spin text-[#F95E1B]" />
            <span>{artifactProgress}</span>
          </div>
        )}

        {/* Konten Utama: Chat atau 6 Artefak */}
        {activeView === 'chat' ? (
          <div className="flex-1 flex flex-col min-h-0">
            <div data-lenis-prevent className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.map((msg) => {
                  if (msg.role === 'user') {
                    if (
                      Array.isArray(msg.metadata?.answers_summary) &&
                      msg.metadata.answers_summary.length > 0
                    ) {
                      return (
                        <AnswersSummaryCard
                          key={msg.id}
                          answers={msg.metadata.answers_summary}
                        />
                      );
                    }

                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-lg rounded-2xl bg-[#151E3D] border border-white/10 px-4 py-2.5 text-xs sm:text-sm text-white shadow">
                          {msg.content}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="space-y-4">
                      <div className="prose-agent max-w-2xl text-xs sm:text-sm">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>

                      {Array.isArray(msg.metadata?.stepper) &&
                        msg.metadata.stepper.length > 0 && (
                          <QuestionStepperCard
                            questions={msg.metadata.stepper}
                            completed={stepperAnswered}
                            loading={busy}
                            onComplete={handleStepperComplete}
                          />
                        )}

                      {msg.metadata?.template_recommendation && (
                        <InlineTemplateCard
                          recommendation={msg.metadata.template_recommendation}
                          recommendedSkillSlugs={
                            msg.metadata.recommended_skill_slugs
                          }
                          allSkills={allSkills}
                          selectedSkillIds={project.selected_skill_ids}
                          onToggleSkill={handleToggleInlineSkill}
                          onUseTemplate={(slug) => handleConfirmTemplate(slug)}
                          onContinueWithoutTemplate={() =>
                            handleConfirmTemplate(null)
                          }
                          onGenerateArtifacts={handleGenerateAllArtifacts}
                          busy={busy || generatingArtifacts}
                          templateConfirmed={project.status === 'ready_artifacts'}
                        />
                      )}

                      {!msg.metadata?.template_recommendation &&
                        msg.metadata?.ready_for_artifacts &&
                        artifacts.length === 0 && (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={handleGenerateAllArtifacts}
                              disabled={generatingArtifacts}
                              className="inline-flex items-center gap-2 rounded-full bg-[#F95E1B] hover:bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {generatingArtifacts ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="h-3.5 w-3.5" />
                              )}
                              Generate 6 Artefak Sekarang
                            </button>
                          </div>
                        )}
                    </div>
                  );
                })}

                {streamingText && (
                  <div className="prose-agent max-w-2xl text-xs sm:text-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {streamingText}
                    </ReactMarkdown>
                  </div>
                )}

                {busy && !streamingText && (
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F95E1B]" />
                    <span>agentCoding sedang berpikir...</span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Bar Input Chat Bawah */}
            <div className="border-t border-white/6 bg-[#0A1128] px-4 sm:px-6 pt-3 pb-4">
              <form
                onSubmit={handleSendMessage}
                className="mx-auto max-w-2xl rounded-2xl bg-[#111933] border border-white/12 p-3 focus-within:border-white/25 transition-colors"
              >
                <AutoResizeTextarea
                  minHeight={40}
                  maxHeight={160}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Ceritakan idemu lebih jauh atau tanya sesuatu..."
                  className="text-xs sm:text-sm"
                />

                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSkillModalOpen(true)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
                    title="Atur Skill Aktif"
                    aria-label="Tambah skill"
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setListening((l) => !l)}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full cursor-pointer',
                        listening
                          ? 'bg-red-500/20 text-red-300'
                          : 'text-[#94A3B8] hover:text-white'
                      )}
                      aria-label="Mikrofon"
                    >
                      {listening ? (
                        <MicOff className="h-3.5 w-3.5" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="submit"
                      disabled={busy || !chatInput.trim()}
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed',
                        chatInput.trim()
                          ? 'bg-[#F95E1B] hover:bg-[#EA580C] text-white'
                          : 'bg-white/8 text-[#64748B]'
                      )}
                      aria-label="Kirim pesan"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </form>
              <p className="mt-2 text-center text-[11px] text-[#64748B]">
                AI bisa salah. Cek lagi hasilnya sebelum dipakai.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-hidden">
            <ArtifactWorkspace
              projectId={project.id}
              projectTitle={project.title}
              artifacts={artifacts}
              generating={generatingArtifacts}
              generatingStage={artifactProgress}
              onArtifactsChange={setArtifacts}
              onGenerateAll={handleGenerateAllArtifacts}
              onRegenerateOne={handleRegenerateOne}
            />
          </div>
        )}
      </div>

      <SkillSelectorModal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        skills={allSkills}
        selectedIds={project.selected_skill_ids}
        onSave={handleSaveSkills}
      />
    </div>
  );
}
