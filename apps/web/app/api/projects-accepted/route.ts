import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TRELLO_API_KEY = process.env.TRELLO_API_KEY?.trim();
const TRELLO_TOKEN = process.env.TRELLO_TOKEN?.trim();
const TRELLO_BOARD_ID = process.env.TRELLO_BOARD_ID?.trim();

interface TrelloCard {
  id: string;
  name: string;
  idMembers: string[];
  dateLastActivity: string;
  idList: string;
  closed: boolean;
}

interface TrelloMember {
  id: string;
  fullName: string;
}

interface TrelloList {
  id: string;
  name: string;
}

function json(body: any, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function trelloFetchJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      const snippet = (txt || "").slice(0, 400);
      throw new Error(`TRELLO_HTTP_${res.status}: ${snippet}`);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export async function GET() {
  console.log("🔄 Fetching accepted projects from Trello...");

  if (!TRELLO_API_KEY || !TRELLO_TOKEN || !TRELLO_BOARD_ID) {
    return json(
      {
        ok: false,
        error: "TRELLO_ENV_MISSING",
        message: "Missing Trello credentials in environment variables",
        details: {
          hasKey: !!TRELLO_API_KEY,
          hasToken: !!TRELLO_TOKEN,
          hasBoardId: !!TRELLO_BOARD_ID,
        },
        data: { projects: [], counts: { today: 0, week: 0 }, total: 0 },
      },
      503
    );
  }

  try {
    const listsUrl =
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/lists` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}&fields=id,name`;

    console.log("📋 Fetching lists...");
    const lists = await trelloFetchJson<TrelloList[]>(listsUrl);
    console.log("✅ Fetched", lists.length, "lists");

    const enProcesoList = lists.find((list) => list.name.toLowerCase().includes("en proceso"));

    if (!enProcesoList) {
      return json({
        ok: true,
        data: {
          projects: [],
          counts: { today: 0, week: 0 },
          total: 0,
          message: 'No se encontró la lista "En proceso"',
        },
      });
    }

    const cardsUrl =
      `https://api.trello.com/1/lists/${enProcesoList.id}/cards` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}&fields=id,name,idMembers,dateLastActivity,closed`;

    const membersUrl =
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/members` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}&fields=id,fullName`;

    console.log('📦 Fetching cards from "En proceso"...');
    console.log("👥 Fetching members...");

    const [cards, members] = await Promise.all([
      trelloFetchJson<TrelloCard[]>(cardsUrl),
      trelloFetchJson<TrelloMember[]>(membersUrl),
    ]);

    const activeCards = cards.filter((card) => !card.closed);

    const memberMap = new Map(members.map((m) => [m.id, m.fullName]));

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);

    const projects = activeCards.map((card) => {
      const pptoMatch = card.name.match(/PPTO\s?(\d+)/i);
      const ppto = pptoMatch ? pptoMatch[1] : null;

      const collaborators = card.idMembers
        .map((memberId) => memberMap.get(memberId))
        .filter((name): name is string => !!name);

      const activityDate = new Date(card.dateLastActivity);

      return {
        id: card.id,
        name: card.name,
        ppto,
        collaborator: collaborators.length > 0 ? collaborators.join(", ") : "Sin asignar",
        acceptedDate: card.dateLastActivity,
        isToday: activityDate >= todayStart,
        isThisWeek: activityDate >= weekStart,
      };
    });

    projects.sort(
      (a, b) => new Date(b.acceptedDate).getTime() - new Date(a.acceptedDate).getTime()
    );

    const counts = {
      today: projects.filter((p) => p.isToday).length,
      week: projects.filter((p) => p.isThisWeek).length,
    };

    const recentProjects = projects.slice(0, 10);

    return json({
      ok: true,
      data: {
        projects: recentProjects,
        counts,
        total: activeCards.length,
      },
    });
  } catch (e: any) {
    const msg =
      e?.name === "AbortError" ? "TRELLO_TIMEOUT" : (e?.message ?? "TRELLO_UNKNOWN_ERROR");

    console.error("❌ Error fetching accepted projects:", e);

    const status = msg === "TRELLO_TIMEOUT" ? 504 : 502;

    return json(
      {
        ok: false,
        error: msg.startsWith("TRELLO_HTTP_") ? "TRELLO_UPSTREAM_ERROR" : msg,
        message: "Failed to fetch accepted projects",
        details: msg,
        data: { projects: [], counts: { today: 0, week: 0 }, total: 0 },
      },
      status
    );
  }
}
