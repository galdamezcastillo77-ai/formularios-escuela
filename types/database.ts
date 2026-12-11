export type QuestionType =
  | "short_text"
  | "paragraph"
  | "multiple_choice"
  | "checkboxes"
  | "dropdown";

export type LogoSize = "small" | "medium" | "large" | "xlarge";

export interface FormRow {
  id: string;
  owner_id: string;
  institution_name: string | null;
  logo_url: string | null;
  logo_size: LogoSize | null;
  background_color: string | null;
  background_image_url: string | null;
  is_quiz: boolean;
  show_score: boolean;
  title: string;
  description: string | null;
  created_at: string;
}

export interface QuestionRow {
  id: string;
  form_id: string;
  type: QuestionType;
  label: string;
  options: string[] | null;
  required: boolean;
  position: number;
}

export type CorrectAnswer = string | string[];

export interface QuestionKeyRow {
  question_id: string;
  correct: CorrectAnswer;
  points: number;
}

export interface ResponseRow {
  id: string;
  form_id: string;
  created_at: string;
}

export type AnswerValue = string | string[] | null;

export interface AnswerRow {
  id: string;
  response_id: string;
  question_id: string;
  value: AnswerValue;
}

export interface SubmitResponseResult {
  response_id: string;
  is_quiz: boolean;
  score: number | null;
  total: number | null;
}
