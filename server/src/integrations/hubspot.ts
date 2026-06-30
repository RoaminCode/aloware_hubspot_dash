import { Client } from '@hubspot/api-client';
import { env } from '../env.js';

/**
 * Wrapper over the official @hubspot/api-client. Uses a private-app access
 * token and the client's built-in rate limiter (HubSpot caps apps near
 * 100 requests / 10s). Methods page through results and normalize records
 * into the small shapes the sync layer needs.
 */

export interface HubSpotContact {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
}

export interface HubSpotDeal {
  id: string;
  name?: string;
  stage?: string;
  amount?: number;
  ownerId?: string;
  closeDate?: string;
  contactIds: string[];
}

export interface HubSpotOwner {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
}

export class HubSpotClient {
  private readonly client: Client;

  constructor(token = env.HUBSPOT_PRIVATE_APP_TOKEN) {
    this.client = new Client({
      accessToken: token,
      limiterOptions: { minTime: 110, maxConcurrent: 5 },
    });
  }

  /** Page through all contacts, normalizing the properties we care about. */
  async getAllContacts(): Promise<HubSpotContact[]> {
    const out: HubSpotContact[] = [];
    let after: string | undefined;
    const properties = ['firstname', 'lastname', 'email', 'phone', 'mobilephone'];
    do {
      const page = await this.client.crm.contacts.basicApi.getPage(100, after, properties);
      for (const r of page.results) {
        const p = r.properties;
        out.push({
          id: r.id,
          firstName: p.firstname ?? undefined,
          lastName: p.lastname ?? undefined,
          email: p.email ?? undefined,
          phone: p.phone ?? p.mobilephone ?? undefined,
        });
      }
      after = page.paging?.next?.after;
    } while (after);
    return out;
  }

  /** Page through all deals with their primary contact associations. */
  async getAllDeals(): Promise<HubSpotDeal[]> {
    const out: HubSpotDeal[] = [];
    let after: string | undefined;
    const properties = ['dealname', 'dealstage', 'amount', 'hubspot_owner_id', 'closedate'];
    do {
      const page = await this.client.crm.deals.basicApi.getPage(
        100,
        after,
        properties,
        undefined,
        ['contacts'],
      );
      for (const r of page.results) {
        const p = r.properties;
        const contactIds =
          r.associations?.contacts?.results?.map((a: { id: string }) => a.id) ?? [];
        out.push({
          id: r.id,
          name: p.dealname ?? undefined,
          stage: p.dealstage ?? undefined,
          amount: p.amount ? Number(p.amount) : undefined,
          ownerId: p.hubspot_owner_id ?? undefined,
          closeDate: p.closedate ?? undefined,
          contactIds,
        });
      }
      after = page.paging?.next?.after;
    } while (after);
    return out;
  }

  /** List CRM owners (HubSpot users) so deals/calls can map to a Sales Coach. */
  async getAllOwners(): Promise<HubSpotOwner[]> {
    const out: HubSpotOwner[] = [];
    let after: string | undefined;
    do {
      const page = await this.client.crm.owners.ownersApi.getPage(undefined, after, 100);
      for (const o of page.results) {
        out.push({
          id: String(o.id),
          email: o.email ?? undefined,
          firstName: o.firstName ?? undefined,
          lastName: o.lastName ?? undefined,
        });
      }
      after = page.paging?.next?.after;
    } while (after);
    return out;
  }
}

export const hubspot = new HubSpotClient();
