'use client';

import * as React from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { TaskItem } from '@/types/database';

interface InteractiveTaskListProps {
  tasks: TaskItem[];
  onSaveTasks: (nextTasks: TaskItem[]) => Promise<void>;
}

export function InteractiveTaskList({
  tasks,
  onSaveTasks,
}: InteractiveTaskListProps) {
  const [newTitle, setNewTitle] = React.useState('');
  const [newPhase, setNewPhase] = React.useState('Fase 1: Setup & Fondasi');
  const [saving, setSaving] = React.useState(false);

  const phases = React.useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of tasks) {
      const list = map.get(task.phase) ?? [];
      list.push(task);
      map.set(task.phase, list);
    }
    return Array.from(map.entries());
  }, [tasks]);

  const completedCount = tasks.filter((t) => t.completed).length;

  async function toggleTask(id: string) {
    const next = tasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    await onSaveTasks(next);
  }

  async function deleteTask(id: string) {
    const next = tasks.filter((t) => t.id !== id);
    await onSaveTasks(next);
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const next: TaskItem[] = [
        ...tasks,
        {
          id: `custom-${Date.now()}`,
          phase: newPhase.trim() || 'Fase Tambahan',
          title: trimmed,
          description: '',
          priority: 'P1',
          completed: false,
        },
      ];
      setNewTitle('');
      await onSaveTasks(next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Progress Bar */}
      <div className="rounded-2xl bg-[#111933] border border-white/10 p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-white">
            Progres Implementasi
          </span>
          <span className="text-[#CBD5E1]">
            {completedCount} dari {tasks.length} task selesai
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#0A1128] overflow-hidden">
          <div
            className="h-full bg-[#F95E1B] transition-all duration-300"
            style={{
              width: `${
                tasks.length > 0
                  ? Math.round((completedCount / tasks.length) * 100)
                  : 0
              }%`,
            }}
          />
        </div>
      </div>

      {/* Form Tambah Task */}
      <form
        onSubmit={handleAddTask}
        className="rounded-2xl bg-[#111933] border border-white/10 p-3.5 flex flex-col sm:flex-row gap-2.5"
      >
        <input
          type="text"
          value={newPhase}
          onChange={(e) => setNewPhase(e.target.value)}
          placeholder="Nama fase..."
          className="sm:w-52 rounded-xl bg-[#0A1128] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
        />
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Tambah task baru ke daftar..."
          className="flex-1 rounded-xl bg-[#0A1128] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
        />
        <Button type="submit" size="sm" disabled={saving || !newTitle.trim()}>
          <Plus className="h-3.5 w-3.5" />
          Tambah
        </Button>
      </form>

      {/* Daftar per Fase: 2 kolom ringkas di mobile, 1 kolom rapi di desktop */}
      <div className="space-y-5">
        {phases.map(([phase, items]) => (
          <div key={phase} className="space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-[#FDBA74] uppercase tracking-wider">
              {phase}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-1 gap-2.5">
              {items.map((task) => (
                <div
                  key={task.id}
                  className={cn(
                    'group rounded-xl border p-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2',
                    task.completed
                      ? 'bg-[#111933]/60 border-emerald-500/25 opacity-75'
                      : 'bg-[#111933] border-white/10 hover:border-white/20'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                        task.completed
                          ? 'bg-[#F95E1B] border-[#F95E1B] text-white'
                          : 'border-white/30 bg-[#0A1128]'
                      )}
                    >
                      {task.completed && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={cn(
                          'text-xs sm:text-sm font-medium leading-snug',
                          task.completed
                            ? 'line-through text-[#94A3B8]'
                            : 'text-white'
                        )}
                      >
                        {task.title}
                      </div>
                      {task.description && (
                        <p className="mt-0.5 text-[11px] text-[#94A3B8] line-clamp-2">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <Badge
                      variant={
                        task.priority === 'P0'
                          ? 'accent'
                          : task.priority === 'P1'
                          ? 'default'
                          : 'muted'
                      }
                      className="text-[10px]"
                    >
                      {task.priority}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="rounded p-1 text-[#64748B] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                      aria-label="Hapus task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
