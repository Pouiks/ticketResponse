import * as fs from 'fs';
import * as path from 'path';
import { getConfig } from './config';
import {
  getTicketConversations,
  extractLastSupportReply,
  Ticket,
} from './freshservice';
import axios, { AxiosInstance } from 'axios';

interface TicketKnowledge {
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

interface KnowledgeBase {
  tickets: TicketKnowledge[];
  indexed_at: string;
  total_tickets: number;
  config: {
    internal_domains: string[];
  };
}

let axiosInstance: AxiosInstance | null = null;

function getAxiosInstance(): AxiosInstance {
  if (!axiosInstance) {
    const config = getConfig();
    axiosInstance = axios.create({
      baseURL: config.freshserviceBaseUrl,
      auth: {
        username: config.freshserviceApiKey,
        password: 'X',
      },
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
  return axiosInstance;
}

/**
 * Récupère TOUS les tickets résolus ou fermés avec pagination
 */
async function getAllResolvedTickets(): Promise<Ticket[]> {
  const client = getAxiosInstance();
  const allTickets: Ticket[] = [];
  let page = 1;
  const perPage = 30; // Limite API Freshservice
  let hasMore = true;

  console.log('📥 Récupération de tous les tickets résolus...');

  while (hasMore) {
    try {
      console.log(`   Page ${page}...`);
      const response = await client.get('/api/v2/tickets', {
        params: {
          per_page: perPage,
          page: page,
        },
      });

      const tickets = response.data.tickets || [];
      
      if (tickets.length === 0) {
        hasMore = false;
        break;
      }

      // Filtrer les tickets résolus ou fermés
      const resolvedTickets = tickets.filter(
        (ticket: Ticket) => ticket.status === 4 || ticket.status === 5
      );

      allTickets.push(...resolvedTickets);
      console.log(`   ✓ ${resolvedTickets.length} tickets résolus trouvés sur cette page (Total: ${allTickets.length})`);

      // Si moins de tickets que demandé, on a atteint la fin
      if (tickets.length < perPage) {
        hasMore = false;
      } else {
        page++;
        // Pause pour respecter les rate limits de l'API
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch (error: any) {
      if (error.response?.status === 429) {
        console.warn('⚠️  Rate limit atteint, pause de 10 secondes...');
        await new Promise(resolve => setTimeout(resolve, 10000));
      } else {
        console.error(`❌ Erreur à la page ${page}:`, error.message);
        hasMore = false;
      }
    }
  }

  return allTickets;
}

/**
 * Extrait des tags simples depuis le texte
 */
function extractTags(text: string): string[] {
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
 * Récupère les conversations avec gestion du rate limiting (429)
 */
async function getTicketConversationsWithRetry(
  ticketId: number,
  maxRetries: number = 3
): Promise<any[]> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await getTicketConversations(ticketId);
    } catch (error: any) {
      const is429 = error.response?.status === 429 || error.message?.includes('429');
      
      if (is429 && attempt < maxRetries) {
        const waitTime = 60000; // 60 secondes
        console.log(`   ⏸️  Rate limit atteint (ticket #${ticketId}), pause de ${waitTime/1000}s... (tentative ${attempt}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      
      throw error;
    }
  }
  throw new Error(`Échec après ${maxRetries} tentatives`);
}

/**
 * Indexe tous les tickets et crée la base de connaissances
 */
async function indexAllTickets(): Promise<void> {
  try {
    console.log('\n🚀 INDEXATION DES TICKETS FRESHSERVICE\n');
    console.log('═══════════════════════════════════════════════════════════════\n');

    const config = getConfig();
    console.log('✓ Configuration chargée');

    // Récupérer tous les tickets résolus
    const allTickets = await getAllResolvedTickets();
    console.log(`\n✓ ${allTickets.length} tickets résolus récupérés au total\n`);

    // Traiter chaque ticket
    const knowledgeTickets: TicketKnowledge[] = [];
    let processed = 0;
    let withAnswer = 0;
    let errors429 = 0;
    let errorsOther = 0;

    console.log('🔍 Extraction des questions/réponses...\n');
    console.log('⏱️  Pause augmentée à 1s entre chaque ticket pour éviter le rate limiting\n');

    for (const ticket of allTickets) {
      try {
        processed++;
        if (processed % 10 === 0) {
          const successRate = ((withAnswer / processed) * 100).toFixed(1);
          console.log(`   Traitement: ${processed}/${allTickets.length} tickets... (${withAnswer} exploitables, ${successRate}% taux)`);
        }

        // Récupérer les conversations avec retry sur 429
        const conversations = await getTicketConversationsWithRetry(ticket.id);
        
        // Extraire question et réponse
        const { question, answer } = extractLastSupportReply(
          conversations,
          config.internalDomains
        );

        // Ne garder que les tickets avec une réponse du support
        if (answer && answer.trim().length > 10) {
          const fullQuestion = question || `${ticket.subject}\n\n${ticket.description}`;
          const tags = extractTags(`${ticket.subject} ${ticket.description} ${fullQuestion}`);

          knowledgeTickets.push({
            id: ticket.id,
            subject: ticket.subject,
            description: ticket.description,
            question: fullQuestion,
            answer: answer,
            status: ticket.status,
            created_at: ticket.created_at,
            updated_at: ticket.updated_at,
            tags: tags,
          });

          withAnswer++;
        }

        // Pause augmentée pour respecter les rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error: any) {
        const is429 = error.response?.status === 429 || error.message?.includes('429');
        if (is429) {
          errors429++;
        } else {
          errorsOther++;
        }
        
        if (processed % 100 === 0 || is429) {
          console.warn(`⚠️  Erreur ticket #${ticket.id}: ${is429 ? 'Rate limit (429)' : error.message.substring(0, 50)}`);
        }
      }
    }

    console.log(`\n✓ ${processed} tickets traités`);
    console.log(`✓ ${withAnswer} tickets avec réponse du support (${((withAnswer/processed)*100).toFixed(1)}%)`);
    console.log(`⚠️  ${errors429} erreurs rate limit (429)`);
    console.log(`⚠️  ${errorsOther} autres erreurs\n`);

    // Créer la base de connaissances
    const knowledgeBase: KnowledgeBase = {
      tickets: knowledgeTickets,
      indexed_at: new Date().toISOString(),
      total_tickets: knowledgeTickets.length,
      config: {
        internal_domains: config.internalDomains,
      },
    };

    // Créer le dossier data s'il n'existe pas
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Sauvegarder la base de connaissances
    const filePath = path.join(dataDir, 'tickets_knowledge.json');
    fs.writeFileSync(filePath, JSON.stringify(knowledgeBase, null, 2), 'utf-8');

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('✅ INDEXATION TERMINÉE !');
    console.log('═══════════════════════════════════════════════════════════════\n');
    console.log(`📊 Statistiques :`);
    console.log(`   - Tickets indexés : ${knowledgeBase.total_tickets}`);
    console.log(`   - Fichier : ${filePath}`);
    console.log(`   - Taille : ${(fs.statSync(filePath).size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   - Date : ${knowledgeBase.indexed_at}\n`);

    console.log('💡 Pour utiliser la base, lancez : npm start <ticket_id>\n');

  } catch (error: any) {
    console.error('\n❌ ERREUR lors de l\'indexation:', error.message);
    if (error.response) {
      console.error('Détails:', error.response.data);
    }
    process.exit(1);
  }
}

// Exécuter l'indexation
indexAllTickets();

