import { Request, Response } from "express";
import { ENV } from "../env.js";
import { trelloGet } from "../trello.js";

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

export async function projectsAcceptedHandler(req: Request, res: Response) {
  console.log("🔄 Fetching accepted projects from Trello...");

  try {
    const listsUrl = `boards/${ENV.TRELLO_BOARD_ID}/lists?fields=id,name`;

    console.log("📋 Fetching lists...");
    const lists = await trelloGet<TrelloList[]>(listsUrl);
    console.log("✅ Fetched", lists.length, "lists");

    const enProcesoList = lists.find((list) => list.name.toLowerCase().includes("en proceso"));

    if (!enProcesoList) {
      return res.json({
        ok: true,
        data: {
          projects: [],
          counts: { today: 0, week: 0 },
          total: 0,
          message: 'No se encontró la lista "En proceso"',
        },
      });
    }

    const cardsUrl = `lists/${enProcesoList.id}/cards?fields=id,name,idMembers,dateLastActivity,closed`;
    const membersUrl = `boards/${ENV.TRELLO_BOARD_ID}/members?fields=id,fullName`;

    console.log('📦 Fetching cards from "En proceso"...');
    console.log("👥 Fetching members...");

    const [cards, members] = await Promise.all([
      trelloGet<TrelloCard[]>(cardsUrl),
      trelloGet<TrelloMember[]>(membersUrl),
    ]);

    const activeCards = cards.filter((card) => !card.closed);

    const memberMap = new Map(members.map((m) => [m.id, m.fullName]));

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);

    const projects = activeCards.map((card) => {
      const pptoMatch = card.name.match(/PPTO\\s?(\\d+)/i);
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

    res.json({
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

    res.status(status).json({
      ok: false,
      error: msg.startsWith("TRELLO_HTTP_") ? "TRELLO_UPSTREAM_ERROR" : msg,
      message: "Failed to fetch accepted projects",
      details: msg,
      data: { projects: [], counts: { today: 0, week: 0 }, total: 0 },
    });
  }
}
