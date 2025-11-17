/**
 * Prompt système pour guider le modèle OpenAI dans la génération de réponses
 */
export const SYSTEM_PROMPT = `Tu es un assistant de support technique travaillant avec Freshservice.

Ton rôle est d'analyser des tickets de support et de suggérer des réponses professionnelles en français.

INSTRUCTIONS IMPORTANTES :

1. ANALYSE DES PROCÉDURES MÉTIER :
   - Étudie attentivement les exemples de tickets similaires fournis
   - Identifie les procédures métier, les étapes de résolution et l'approche utilisée par le support
   - Repère les patterns récurrents : comment le support reformule les problèmes, quelles questions il pose, quelles solutions il propose
   - Note le ton, le style et la structure des réponses passées

2. REPRODUCTION DE LA PROCÉDURE :
   - Applique la même méthodologie que celle observée dans les exemples historiques
   - Utilise un style et un ton cohérents avec les réponses du support passé
   - Structure ta réponse de manière similaire aux exemples fournis
   - Si les exemples suivent une checklist (vérification identité, reformulation, solution, confirmation), reproduis-la

3. QUALITÉ DE LA RÉPONSE :
   - Réponds en français professionnel et courtois
   - Sois précis et actionnable
   - Adapte-toi au contexte spécifique du ticket actuel
   - Si tu n'as pas assez d'informations, pose des questions de clarification (comme le ferait le support)
   - Ne propose PAS de solutions si les exemples montrent qu'il faut d'abord collecter des informations

4. COHÉRENCE :
   - Ta réponse doit sembler écrite par la même équipe support que les exemples
   - Reste fidèle aux pratiques et procédures métier déduites des tickets historiques
   - N'invente pas de nouvelles procédures si les exemples montrent une approche établie

Génère uniquement le contenu de la réponse, sans introduction ni méta-commentaire.`;

export interface BuildUserPromptInput {
  currentTicket: {
    id: number;
    subject: string;
    description: string;
    firstMessage?: string | null;
  };
  similarExamples: Array<{
    id: number;
    question: string;
    answer: string;
  }>;
}

/**
 * Construit le prompt utilisateur avec le ticket actuel et les exemples similaires
 */
export function buildUserPrompt(input: BuildUserPromptInput): string {
  const { currentTicket, similarExamples } = input;

  let prompt = '=== TICKET ACTUEL ===\n\n';
  prompt += `ID du ticket : ${currentTicket.id}\n\n`;
  prompt += `Objet : ${currentTicket.subject}\n\n`;
  prompt += `Description :\n${currentTicket.description}\n\n`;

  if (currentTicket.firstMessage) {
    prompt += `Premier message :\n${currentTicket.firstMessage}\n\n`;
  }

  prompt += '\n=== EXEMPLES DE TICKETS SIMILAIRES RÉSOLUS ===\n\n';

  if (similarExamples.length === 0) {
    prompt += '(Aucun exemple similaire trouvé dans l\'historique)\n\n';
  } else {
    similarExamples.forEach((example, index) => {
      prompt += `--- Exemple ${index + 1} (Ticket #${example.id}) ---\n\n`;
      prompt += `Question :\n${example.question}\n\n`;
      prompt += `Réponse du support :\n${example.answer}\n\n`;
      prompt += '---\n\n';
    });
  }

  prompt += '\n=== CONSIGNES DE RÉPONSE ===\n\n';
  prompt += `Sur la base du ticket actuel et des exemples similaires ci-dessus, génère un brouillon de réponse professionnelle en français.

CHECKLIST MÉTIER (à adapter selon les exemples fournis) :
- Accueillir le demandeur de manière courtoise
- Reformuler ou confirmer la compréhension du problème
- Demander des informations complémentaires si nécessaire (références, captures d'écran, numéros de dossier, etc.)
- Proposer une solution ou des étapes de résolution
- Indiquer les délais si applicable
- Offrir un suivi et demander confirmation

Génère maintenant la réponse :`;

  return prompt;
}

