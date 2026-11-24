import { elasticsearch } from "../config/elasticsearch";

const INDEX = "reachinbox_emails";

interface EmailDocument {
  id: string;
  userId: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: Date;
  sentAt?: Date | null;
}

export async function indexEmail(email: EmailDocument) {
  await elasticsearch.index({
    index: INDEX,
    id: email.id,
    document: {
      emailId: email.id,
      userId: email.userId,
      recipient: email.recipient,
      recipientSearch: email.recipient,
      subject: email.subject,
      body: email.body,
      status: email.status,
      scheduledAt: email.scheduledAt,
      sentAt: email.sentAt ?? null,
    },
    refresh: "wait_for",
  });
}

export async function searchEmails(
  userId: string,
  searchText: string,
  status?: string,
) {
  const filters: object[] = [{ term: { userId } }];

  if (status) {
    filters.push({ term: { status } });
  }

  const query = searchText.trim()
    ? {
        multi_match: {
          query: searchText,
          fields: ["recipientSearch", "subject^2", "body"],
          type: "best_fields" as const,
          fuzziness: "AUTO" as const,
        },
      }
    : {
        match_all: {},
      };

  const result = await elasticsearch.search({
    index: INDEX,
    size: 100,
    query: {
      bool: {
        must: [query],
        filter: filters,
      },
    },
    sort: [{ scheduledAt: { order: "desc" } }],
  });

  return result.hits.hits.map((hit) => hit._source);
}
