export type SecurityQuestion = {
  id: number;
  text: string;
  weak?: boolean;
};

export const SECURITY_QUESTIONS: SecurityQuestion[] = [
  { id: 1, text: "¿Cuál es el nombre de tu primera mascota?" },
  { id: 2, text: "¿Cuál era tu comida favorita de niño/a?" },
  { id: 3, text: "¿En qué ciudad naciste?" },
  { id: 4, text: "¿Cuál es el nombre de tu mejor amigo/a de la infancia?" },
  { id: 5, text: "¿Cuál era el nombre de tu primera escuela?" },
  { id: 6, text: "¿Cuál es tu equipo deportivo favorito?" },
  { id: 7, text: "¿Cuál es una canción que te recuerde a tu infancia?" },
  { id: 8, text: "¿Cuál es tu lugar favorito para vacacionar?" },
  { id: 9, text: "¿Cuál fue el nombre de tu primer trabajo?" },
  { id: 10, text: "¿Cuál es tu postre favorito?" },
  { id: 11, text: "¿Cuál es el nombre de tu pareja?", weak: true },
  { id: 12, text: "¿Cuál es tu color favorito?", weak: true },
];

export const SECURITY_QUESTION_IDS = SECURITY_QUESTIONS.map(
  (question) => question.id,
);

export const WEAK_SECURITY_QUESTION_IDS = new Set([11, 12]);

export function getSecurityQuestion(id: number): SecurityQuestion | null {
  return SECURITY_QUESTIONS.find((question) => question.id === id) ?? null;
}

export function isWeakSecurityQuestion(id: number): boolean {
  return WEAK_SECURITY_QUESTION_IDS.has(id);
}

export function hasWeakQuestionPair(first: number, second: number): boolean {
  return isWeakSecurityQuestion(first) && isWeakSecurityQuestion(second);
}
