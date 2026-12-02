export type ChapterId =
  | 'ch01'
  | 'ch02'
  | 'ch03'
  | 'ch04'
  | 'ch05'
  | 'ch06'
  | 'ch07'
  | 'ch08'
  | 'ch09'
  | 'ch10'
  | 'ch11'
  | 'ch12';

export type ChapterMode = 'core' | 'compact' | 'mixed';

export type LabId =
  | 'pointer-memory'
  | 'deep-shallow-copy'
  | 'linked-list-josephus'
  | 'recursion-stack'
  | 'inheritance-vtable'
  | 'concurrency-pool'
  | 'tcp-socket';

export interface TextBlockContent {
  type: 'paragraph';
  text: string;
}

export interface CodeBlockContent {
  type: 'code';
  language: 'cpp' | 'sql' | 'text';
  title?: string;
  code: string;
  pptRef?: string;
}

export interface BulletListBlockContent {
  type: 'list';
  title?: string;
  items: string[];
}

export interface ComparisonTableBlockContent {
  type: 'table';
  title?: string;
  headers: string[];
  rows: string[][];
}

export interface ExamTrapBlockContent {
  type: 'trap';
  title: string;
  body: string;
  wrongCode?: string;
  rightCode?: string;
}

export interface PedagogicalFlowBlockContent {
  type: 'flow';
  title: string;
  steps: { label: string; detail: string }[];
}

export type ContentBlock =
  | TextBlockContent
  | CodeBlockContent
  | BulletListBlockContent
  | ComparisonTableBlockContent
  | ExamTrapBlockContent
  | PedagogicalFlowBlockContent;

export interface CodeFillBlank {
  id: string;
  placeholder?: string;
  answer: string;
  acceptableAnswers?: string[];
  hint: string;
}

export interface CodeFillExercise {
  id: string;
  title: string;
  prompt: string;
  codeTemplate: string;
  blanks: CodeFillBlank[];
  explanation: string;
}

export interface TracerVariable {
  name: string;
  value: string;
  address?: string;
  changed?: boolean;
}

export interface CodeTracerStep {
  line: number;
  explanation: string;
  variables: TracerVariable[];
  output?: string;
  highlightTag?: string;
}

export interface CodeTracerScene {
  id: string;
  chapterId: ChapterId;
  title: string;
  subtitle: string;
  pptRef?: string;
  code: string;
  steps: CodeTracerStep[];
}

export interface SelfCheckItem {
  id: string;
  statement: string;
  examTip: string;
}

export interface Section {
  id: string;
  chapterId: ChapterId;
  order: number;
  title: string;
  mode: 'core' | 'compact';
  estimatedMinutes: number;
  analogy: string;
  problemContext?: string;
  blocks: ContentBlock[];
  microExercises: CodeFillExercise[];
  labId?: LabId;
  tracerIds?: string[];
}

export interface Chapter {
  id: ChapterId;
  order: number;
  title: string;
  subtitle: string;
  pptSources: string[];
  mode: ChapterMode;
  examWeight: 1 | 2 | 3 | 4 | 5;
  estimatedMinutes: number;
  coreQuestionTypes: string[];
  thesis: string;
  sections: Section[];
  checklist: SelfCheckItem[];
}

export interface SearchHit {
  kind: 'chapter' | 'section' | 'question' | 'lab';
  id: string;
  title: string;
  subtitle: string;
  snippet: string;
  chapterId?: ChapterId;
  path: string;
  pptRef?: string;
}
