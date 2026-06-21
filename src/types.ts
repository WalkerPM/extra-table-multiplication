export interface BaseQuestion {
  title: string;
  correctAnswer: string;
}

export type QuizLevel = 'A' | 'B' | 'C';

export interface QuizResult {
  score: number;
  total: number;
  percentage: number;
  level: QuizLevel;
  answers: {
    questionTitle: string;
    correctAnswer: string;
    selectedAnswer: string | null;
    isCorrect: boolean;
  }[];
  timeSpentSeconds: number;
}
