import { loadKnowledgeBase, displayKnowledgeBaseStats } from './searchTickets';

/**
 * Script pour afficher les statistiques de la base de connaissances
 */
async function main() {
  console.log('\n');
  
  const knowledgeBase = loadKnowledgeBase();
  
  if (!knowledgeBase) {
    console.error('❌ ERREUR : Base de connaissances introuvable.');
    console.error('\n💡 Vous devez d\'abord indexer vos tickets avec :');
    console.error('   npm run index\n');
    process.exit(1);
  }

  displayKnowledgeBaseStats(knowledgeBase);
}

main();

