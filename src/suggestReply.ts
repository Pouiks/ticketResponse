import OpenAI from 'openai';
import { getConfig } from './config';
import {
  getTicketById,
  getTicketConversations,
} from './freshservice';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt';
import {
  loadKnowledgeBase,
  searchSimilarTickets,
  extractTags,
} from './searchTickets';

/**
 * Fonction principale du CLI
 */
async function main() {
  try {
    // 1. Lire le ticket_id depuis les arguments
    const ticketIdArg = process.argv[2];
    if (!ticketIdArg) {
      console.error('❌ Erreur : Veuillez fournir un ticket_id en argument.');
      console.error('Usage : node dist/suggestReply.js <ticket_id>');
      console.error('Ou : npm start <ticket_id>');
      process.exit(1);
    }

    const ticketId = parseInt(ticketIdArg, 10);
    if (isNaN(ticketId)) {
      console.error('❌ Erreur : Le ticket_id doit être un nombre valide.');
      process.exit(1);
    }

    console.log(`\n🔍 Analyse du ticket #${ticketId}...\n`);

    // 2. Charger la configuration
    const config = getConfig();
    console.log('✓ Configuration chargée');

    // 3. Charger la base de connaissances locale
    console.log('✓ Chargement de la base de connaissances...');
    const knowledgeBase = loadKnowledgeBase();
    
    if (!knowledgeBase) {
      console.error('\n❌ ERREUR : Base de connaissances introuvable.');
      console.error('\n💡 Vous devez d\'abord indexer vos tickets avec :');
      console.error('   npm run index\n');
      process.exit(1);
    }

    console.log(`✓ Base chargée : ${knowledgeBase.total_tickets} tickets indexés`);
    console.log(`   (dernière indexation : ${new Date(knowledgeBase.indexed_at).toLocaleString('fr-FR')})`);

    // 4. Récupérer le ticket courant + conversations
    console.log('✓ Récupération du ticket courant...');
    const currentTicket = await getTicketById(ticketId);
    const currentConversations = await getTicketConversations(ticketId);

    // Construire la question actuelle
    let currentQuestionText = `${currentTicket.subject}\n\n${currentTicket.description}`;
    
    // Ajouter le premier message s'il existe
    const firstIncoming = currentConversations
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .find(conv => conv.incoming === true);
    
    const firstMessage = firstIncoming?.body_text || null;
    if (firstMessage) {
      currentQuestionText += `\n\n${firstMessage}`;
    }

    console.log(`✓ Ticket courant récupéré : "${currentTicket.subject}"`);

    // 5. Extraire les tags du ticket actuel
    const currentTags = extractTags(currentQuestionText);

    // 6. Rechercher les tickets similaires dans la base locale
    console.log('✓ Recherche de tickets similaires...');
    const searchResults = searchSimilarTickets(
      currentQuestionText,
      currentTags,
      knowledgeBase,
      5, // Chercher 5 résultats
      2  // Score minimum de 2
    );

    // Prendre les 3 meilleurs
    const topExamples = searchResults
      .slice(0, 3)
      .map(result => ({
        id: result.ticket.id,
        question: result.ticket.question,
        answer: result.ticket.answer,
        score: result.score,
      }));

    console.log(`✓ ${topExamples.length} tickets similaires trouvés`);
    if (topExamples.length > 0) {
      console.log(`   Tickets les plus similaires : ${topExamples.map(ex => `#${ex.id} (score: ${ex.score})`).join(', ')}`);
      if (currentTags.length > 0) {
        console.log(`   Tags identifiés : ${currentTags.join(', ')}`);
      }
    } else {
      console.warn('   ⚠️  Aucun ticket similaire trouvé (score trop faible)');
      console.warn('   La réponse sera plus générique.');
    }

    // 7. Construire le prompt
    const userPrompt = buildUserPrompt({
      currentTicket: {
        id: currentTicket.id,
        subject: currentTicket.subject,
        description: currentTicket.description,
        firstMessage: firstMessage,
      },
      similarExamples: topExamples.map(({ id, question, answer }) => ({ id, question, answer })),
    });

    // 8. Appeler OpenAI
    console.log('✓ Génération de la réponse avec OpenAI...\n');
    const openai = new OpenAI({ apiKey: config.openAiApiKey });

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
    });

    const suggestedReply = completion.choices[0]?.message?.content || '';

    // 9. Afficher la réponse générée
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('📝 BROUILLON DE RÉPONSE SUGGÉRÉE');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log(suggestedReply);
    console.log('\n═══════════════════════════════════════════════════════════════\n');

    console.log('✅ Réponse générée avec succès !');
    console.log(`📊 Tokens utilisés : ${completion.usage?.total_tokens || 'N/A'}`);

  } catch (error: any) {
    console.error('\n❌ ERREUR :', error.message);
    if (error.response) {
      console.error('Détails :', error.response.data);
    }
    process.exit(1);
  }
}

// Exécuter le script
main();

