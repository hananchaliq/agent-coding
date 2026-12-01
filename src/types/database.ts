export type ProjectMode = 'plan' | 'design';
export type AIProvider = 'gemini' | 'openai';
export type ArtifactType =
  | 'prd'
  | 'db_schema'
  | 'logic_flow'
  | 'ui_design'
  | 'tasks'
  | 'master_prompt';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface UserSettings {
  user_id: string;
  ai_provider: AIProvider;
  gemini_api_key_enc: string | null;
  openai_api_key_enc: string | null;
  openai_base_url: string | null;
  default_model: string;
  github_token_enc: string | null;
  updated_at: string;
}

export interface TemplatePreviewImage {
  title: string;
  caption: string;
}

export interface TemplateItem {
  id: string;
  slug: string;
  name: string;
  version: string;
  description: string;
  suitable_for: string;
  tech_stack: string[];
  preview_images: TemplatePreviewImage[];
  features: string[];
  starter_prompt: string;
  usage_count: number;
  created_at: string;
}

export interface SupplementaryFile {
  path: string;
  title: string;
  size_bytes: number;
}

export interface SkillIndex {
  id: string;
  category_slug: string;
  content_md: string;
  mapped_skill_slugs: string[];
  content_hash: string;
  last_synced_at: string;
}

export interface AgentSkill {
  id: string;
  slug: string;
  name: string;
  categories: string[];
  description: string;
  content_md: string;
  supplementary_files: SupplementaryFile[];
  file_path: string;
  content_hash: string;
  is_active: boolean;
  source: 'local_sync' | 'manual';
  last_synced_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  mode: ProjectMode;
  template_id: string | null;
  repo_url: string | null;
  selected_skill_ids: string[];
  status: string;
  created_at: string;
  updated_at: string;
}

export interface StepperOption {
  id: string;
  label: string;
  recommended?: boolean;
}

export interface StepperQuestion {
  step: number;
  topic: string;
  question: string;
  options: StepperOption[];
}

export interface StepperAnswer {
  step: number;
  question: string;
  answer: string;
}

export interface TemplateRecommendation {
  templateSlug: string;
  templateName: string;
  rationale: string;
  isFree: boolean;
}

export interface MessageMetadata {
  stepper?: StepperQuestion[];
  answers_summary?: StepperAnswer[];
  template_recommendation?: TemplateRecommendation | null;
  recommended_skill_slugs?: string[];
  attachments?: Array<{ name: string; type: string; size: number }>;
  ready_for_artifacts?: boolean;
}

export interface Message {
  id: string;
  project_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata: MessageMetadata;
  created_at: string;
}

export interface TaskItem {
  id: string;
  phase: string;
  title: string;
  description: string;
  priority: 'P0' | 'P1' | 'P2';
  completed: boolean;
}

export interface ProjectArtifact {
  id: string;
  project_id: string;
  type: ArtifactType;
  content_md: string;
  structured_data: {
    tasks?: TaskItem[];
    [key: string]: unknown;
  };
  version: number;
  updated_at: string;
}
