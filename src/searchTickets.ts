import * as fs from 'fs';
import * as path from 'path';

export interface TicketKnowledge {
  id: number;
  subject: string;
  description: string;
  question: string;
  answer: string;
  status: number;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface KnowledgeBase {
  tickets: TicketKnowledge[];
  indexed_at: string;
  total_tickets: number;
  config: {
    internal_domains: string[];
  };
}

/**
 * Charge la base de connaissances depuis le fichier JSON
 */
export function loadKnowledgeBase(): KnowledgeBase | null {
  const filePath = path.join(process.cwd(), 'data', 'tickets_knowledge.json');
  
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error('❌ Erreur lors du chargement de la base de connaissances:', error);
    return null;
  }
}

/**
 * Tokenize et normalise un texte
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\sàâäéèêëïîôùûüÿœæç]/g, ' ') // Garder les accents
    .split(/\s+/)
    .filter(word => word.length > 2); // Ignorer les mots de moins de 3 caractères
}

/**
 * Calcule le score TF (Term Frequency) pour chaque mot
 */
function calculateTF(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  const totalTokens = tokens.length;

  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1);
  }

  // Normaliser par le nombre total de tokens
  for (const [token, count] of tf.entries()) {
    tf.set(token, count / totalTokens);
  }

  return tf;
}

/**
 * Calcule un score de similarité amélioré entre deux textes
 * Combine le comptage de mots communs avec la pondération par tags
 */
export function calculateSimilarityScore(
  currentText: string,
  currentTags: string[],
  candidateText: string,
  candidateTags: string[]
): number {
  // Tokenize les deux textes
  const currentTokens = new Set(tokenize(currentText));
  const candidateTokens = new Set(tokenize(candidateText));

  // Score basé sur les mots communs
  let commonWordsScore = 0;
  for (const token of currentTokens) {
    if (candidateTokens.has(token)) {
      commonWordsScore++;
    }
  }

  // Score basé sur les tags communs (pondéré x3)
  let commonTagsScore = 0;
  for (const tag of currentTags) {
    if (candidateTags.includes(tag)) {
      commonTagsScore += 3; // Les tags ont plus de poids
    }
  }

  return commonWordsScore + commonTagsScore;
}

export interface SearchResult {
  ticket: TicketKnowledge;
  score: number;
}

/**
 * Recherche les tickets les plus similaires dans la base de connaissances
 */
export function searchSimilarTickets(
  currentText: string,
  currentTags: string[],
  knowledgeBase: KnowledgeBase,
  limit: number = 3,
  minScore: number = 2
): SearchResult[] {
  const results: SearchResult[] = [];

  for (const ticket of knowledgeBase.tickets) {
    const candidateText = `${ticket.subject} ${ticket.description} ${ticket.question}`;
    const score = calculateSimilarityScore(
      currentText,
      currentTags,
      candidateText,
      ticket.tags
    );

    if (score >= minScore) {
      results.push({ ticket, score });
    }
  }

  // Trier par score décroissant et limiter les résultats
  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Extrait des tags depuis un texte (même logique que dans indexTickets.ts)
 */
export function extractTags(text: string): string[] {
  const lowerText = text.toLowerCase();
  const commonTags = [
    'paiement', 'payment', 'virement', 'carte', 'cb', 'paytweak',
    'mot de passe', 'password', 'accès', 'access', 'vpn',
    'email', 'mail', 'compte', 'account',
    'bug', 'erreur', 'error', 'problème', 'issue',
    'facture', 'invoice', 'devis', 'quote',
    'urgent', 'priority', 'bloqué', 'blocked',
  ];

  return commonTags.filter(tag => lowerText.includes(tag));
}

/**
 * Affiche des statistiques sur la base de connaissances
 */
export function displayKnowledgeBaseStats(knowledgeBase: KnowledgeBase): void {
  console.log('\n📊 STATISTIQUES DE LA BASE DE CONNAISSANCES\n');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`Total de tickets indexés : ${knowledgeBase.total_tickets}`);
  console.log(`Date d'indexation : ${new Date(knowledgeBase.indexed_at).toLocaleString('fr-FR')}`);
  console.log(`Domaines internes : ${knowledgeBase.config.internal_domains.join(', ')}`);

  // Compter les tickets par tag
  const tagCounts = new Map<string, number>();
  for (const ticket of knowledgeBase.tickets) {
    for (const tag of ticket.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }

  console.log('\n🏷️  Tags les plus fréquents :');
  const sortedTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  for (const [tag, count] of sortedTags) {
    console.log(`   - ${tag}: ${count} tickets`);
  }

  console.log('═══════════════════════════════════════════════════════════════\n');
}

