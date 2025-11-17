import axios, { AxiosInstance } from 'axios';
import { getConfig } from './config';

export interface Ticket {
    id: number;
    subject: string;
    description: string;
    status: number;
    group_id?: number;
    requester_id?: number;
    [key: string]: any;
}

export interface Conversation {
    id: number;
    ticket_id: number;
    body_text: string;
    incoming: boolean;
    from_email?: string;
    private: boolean;
    created_at: string;
    [key: string]: any;
}

let axiosInstance: AxiosInstance | null = null;

/**
 * Initialise l'instance axios pour les appels API Freshservice
 */
function getAxiosInstance(): AxiosInstance {
    if (!axiosInstance) {
        const config = getConfig();
        axiosInstance = axios.create({
            baseURL: config.freshserviceBaseUrl,
            auth: {
                username: config.freshserviceApiKey,
                password: 'X', // Freshservice utilise l'API key comme username, password peut être n'importe quoi
            },
            headers: {
                'Content-Type': 'application/json',
            },
        });
    }
    return axiosInstance;
}

/**
 * Récupère un ticket par son ID
 */
export async function getTicketById(id: number): Promise<Ticket> {
    const client = getAxiosInstance();
    try {
        const response = await client.get(`/api/v2/tickets/${id}`);
        return response.data.ticket;
    } catch (error: any) {
        throw new Error(
            `Erreur lors de la récupération du ticket ${id}: ${error.message}`
        );
    }
}

/**
 * Récupère les conversations d'un ticket
 */
export async function getTicketConversations(id: number): Promise<Conversation[]> {
    const client = getAxiosInstance();
    try {
        const response = await client.get(`/api/v2/tickets/${id}/conversations`);
        return response.data.conversations || [];
    } catch (error: any) {
        throw new Error(
            `Erreur lors de la récupération des conversations du ticket ${id}: ${error.message}`
        );
    }
}

/**
 * Récupère les derniers tickets résolus
 * @param limit Nombre maximum de tickets à récupérer
 */
export async function getRecentResolvedTickets(limit: number): Promise<Ticket[]> {
    const client = getAxiosInstance();
    try {
        // Freshservice API v2 : récupération des tickets avec pagination
        // On récupère par page de 30 (limite API)
        const perPage = Math.min(limit, 30);
        const allTickets: Ticket[] = [];
        let page = 1;
        const maxPages = Math.ceil(limit / perPage);

        while (allTickets.length < limit && page <= maxPages) {
            const response = await client.get('/api/v2/tickets', {
                params: {
                    per_page: perPage,
                    page: page,
                },
            });

            const tickets = response.data.tickets || [];
            if (tickets.length === 0) break;

            // Filtrer les tickets résolus ou fermés (status 4 = Resolved, 5 = Closed)
            const resolvedTickets = tickets.filter(
                (ticket: Ticket) => ticket.status === 4 || ticket.status === 5
            );

            allTickets.push(...resolvedTickets);
            page++;

            // Si on a moins de tickets que demandé dans cette page, il n'y en a plus
            if (tickets.length < perPage) break;
        }

        return allTickets.slice(0, limit);
    } catch (error: any) {
        throw new Error(
            `Erreur lors de la récupération des tickets résolus: ${error.message}`
        );
    }
}

/**
 * Extrait la dernière réponse du support et la première question depuis les conversations
 * @param conversations Liste des conversations d'un ticket
 * @param internalDomains Liste des domaines internes du support
 * @returns Objet contenant la question et la réponse, ou null si non trouvées
 */
export function extractLastSupportReply(
    conversations: Conversation[],
    internalDomains: string[]
): { question: string | null; answer: string | null } {
    // Trier par date de création (ASC)
    const sortedConversations = [...conversations].sort((a, b) => {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    // Trouver la première question (incoming = true)
    const firstIncoming = sortedConversations.find(conv => conv.incoming === true);
    const question = firstIncoming?.body_text || null;

    // Trouver la dernière réponse du support
    // (incoming = false OU from_email contient un domaine interne)
    let lastSupportReply: Conversation | null = null;

    for (const conv of sortedConversations) {
        const isSupport =
            conv.incoming === false ||
            (conv.from_email && internalDomains.some(domain =>
                conv.from_email?.toLowerCase().includes(domain.toLowerCase())
            ));

        if (isSupport) {
            lastSupportReply = conv;
        }
    }

    const answer = lastSupportReply?.body_text || null;

    return { question, answer };
}

