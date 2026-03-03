import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TRELLO_API_KEY = process.env.TRELLO_API_KEY?.trim();
const TRELLO_TOKEN = process.env.TRELLO_TOKEN?.trim();
const TRELLO_BOARD_ID = process.env.TRELLO_BOARD_ID?.trim();

interface TrelloCard {
  id: string;
  name: string;
  due: string | null;
  dueComplete: boolean;
  idMembers: string[];
  dateLastActivity: string;
  labels: Array<{ name: string; color: string }>;
  idList: string;
  closed: boolean;
}

interface TrelloMember {
  id: string;
  fullName: string;
  username: string;
  avatarUrl?: string;
}

interface TrelloList {
  id: string;
  name: string;
}

const EXCLUDED_LIST_NAMES = [
  "en espera de revisión",
  "revisión final",
  "documentos a imprimir en el día",
  "a imprimir",
  "entregados",
  "enviado digital",
];

const PARAGUAY_TZ = "America/Asuncion";

function json(
  body: any,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isWorkingHours(): boolean {
  const now = new Date();
  const paraguayTime = new Date(now.toLocaleString("en-US", { timeZone: PARAGUAY_TZ }));
  const day = paraguayTime.getDay();
  const hour = paraguayTime.getHours();
  return day >= 1 && day <= 5 && hour >= 8 && hour < 18;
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
  console.log("🔄 Starting Trello sync...");
  console.log("📌 Board ID:", TRELLO_BOARD_ID);
  console.log("🔑 API Key exists:", !!TRELLO_API_KEY);
  console.log("🎫 Token exists:", !!TRELLO_TOKEN);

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
      },
      503
    );
  }

  try {
    const cardsUrl =
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/cards` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}` +
      `&fields=id,name,due,dueComplete,idMembers,dateLastActivity,labels,idList,closed`;

    const membersUrl =
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/members` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}` +
      `&fields=id,fullName,username,avatarUrl`;

    const listsUrl =
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/lists` +
      `?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}` +
      `&fields=id,name`;

    console.log("🔗 Fetching cards/members/lists...");

    const [cards, members, lists] = await Promise.all([
      trelloFetchJson<TrelloCard[]>(cardsUrl),
      trelloFetchJson<TrelloMember[]>(membersUrl),
      trelloFetchJson<TrelloList[]>(listsUrl),
    ]);

    console.log("✅ Fetched", cards.length, "cards");
    console.log("✅ Fetched", members.length, "members");
    console.log("✅ Fetched", lists.length, "lists");

    const doneListIds = lists
      .filter((list) => {
        const n = list.name.toLowerCase();
        return (
          n.includes("done") ||
          n.includes("completa") ||
          n.includes("terminado") ||
          n.includes("finished")
        );
      })
      .map((list) => list.id);

    const excludedListIds = lists
      .filter((list) =>
        EXCLUDED_LIST_NAMES.some((excluded) =>
          list.name.toLowerCase().includes(excluded.toLowerCase())
        )
      )
      .map((list) => list.id);

    console.log("📋 Done lists:", doneListIds.length);
    console.log("🚫 Excluded lists:", excludedListIds.length);

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const inWorkingHours = isWorkingHours();

    console.log("📅 Current month range:", firstDayOfMonth.toISOString(), "to", lastDayOfMonth.toISOString());
    console.log("🕐 Working hours:", inWorkingHours);

    const collaborators = members.map((member) => {
      const memberCards = cards.filter(
        (card) => card.idMembers.includes(member.id) && !card.closed
      );

      const activeCards = memberCards.filter(
        (card) => !doneListIds.includes(card.idList) && !excludedListIds.includes(card.idList)
      );

      const activosHoy = activeCards.length;
      const cardsEnProceso = activeCards;

      const lateCardsThisMonth = memberCards.filter((card) => {
        if (!card.due) return false;

        const dueDate = new Date(card.due);

        const isDueInCurrentMonth = dueDate >= firstDayOfMonth && dueDate <= lastDayOfMonth;
        if (!isDueInCurrentMonth) return false;

        const hasLateLabelByCollaborator = card.labels.some((label) =>
          label.name.toLowerCase().includes("entrega tardía del colaborador")
        );
        if (hasLateLabelByCollaborator) return true;

        const isLate = dueDate < now && !card.dueComplete && !doneListIds.includes(card.idList);
        return isLate;
      });

      const tardiosMes = lateCardsThisMonth.length;

      const dueIn24h = activeCards.filter((card) => {
        if (!card.due || card.dueComplete) return false;
        const dueDate = new Date(card.due);
        return dueDate >= now && dueDate <= next24h;
      });

      const vencenEn24h = dueIn24h.length;

      let totalQuality = 0;
      let qualityCount = 0;

      memberCards.forEach((card) => {
        card.labels.forEach((label) => {
          const qaMatch =
            label.name.match(/QA[:\s]*(\d+)/i) ||
            label.name.match(/Quality[:\s]*(\d+)/i) ||
            label.name.match(/(\d+)[★⭐]/);

          if (qaMatch) {
            const score = parseInt(qaMatch[1], 10);
            if (score >= 1 && score <= 5) {
              totalQuality += score;
              qualityCount++;
            }
          }
        });
      });

      const calidadPromedio = qualityCount > 0 ? totalQuality / qualityCount : 4.5;
      const qaMissingCount = memberCards.length - qualityCount;
      const hasInsufficientQA = qualityCount === 0 && memberCards.length > 0;

      const hasNoDisponibleLabel = memberCards.some((card) =>
        card.labels.some((label) => label.name === "No disponible")
      );

      let estadoOperativo = "Disponible";
      let ocupadoHasta: string | null = null;

      if (hasNoDisponibleLabel) {
        estadoOperativo = "No disponible";
      } else if (cardsEnProceso.length > 0) {
        estadoOperativo = "Ocupado";

        const futureDueDates = cardsEnProceso
          .filter((card) => card.due)
          .map((card) => new Date(card.due!))
          .filter((date) => date > now)
          .sort((a, b) => a.getTime() - b.getTime());

        if (futureDueDates.length > 0) {
          const nearestDue = futureDueDates[0];
          ocupadoHasta = nearestDue.toLocaleTimeString("es-ES", {
            timeZone: PARAGUAY_TZ,
            hour: "2-digit",
            minute: "2-digit",
          });
        }

        if (!inWorkingHours) {
          estadoOperativo = "Ocupado (fuera de horario)";
        }
      } else if (!inWorkingHours) {
        estadoOperativo = "No disponible";
      }

      const pptos: string[] = [];
      memberCards.forEach((card) => {
        const pptoMatch = card.name.match(/PPTO\s?\d+/gi);
        if (pptoMatch) pptos.push(...pptoMatch);
      });
      const pptoActivo = pptos.length > 0 ? pptos[0] : null;

      return {
        id: member.id,
        name: member.fullName,
        avatar:
          member.avatarUrl ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(member.fullName)}`,
        calidadPromedio,
        tardiosMes,
        activosHoy,
        vencenEn24h,
        qaMissingCount,
        hasInsufficientQA,
        bloqueos: 0,
        estadoOperativo,
        ocupadoHasta,
        pptoActivo,
        cardsEnProceso: cardsEnProceso.length,
      };
    });

    return json({
      ok: true,
      data: {
        collaborators,
        syncTime: new Date().toISOString(),
        totalCards: cards.length,
        totalMembers: members.length,
        currentMonth: {
          start: firstDayOfMonth.toISOString(),
          end: lastDayOfMonth.toISOString(),
        },
      },
    });
  } catch (e: any) {
    const msg =
      e?.name === "AbortError" ? "TRELLO_TIMEOUT" : (e?.message ?? "TRELLO_UNKNOWN_ERROR");

    console.error("❌ Error fetching Trello data:", e);

    // 504 si timeout, 502 si otro error de Trello
    const status = msg === "TRELLO_TIMEOUT" ? 504 : 502;

    return json(
      {
        ok: false,
        error: msg.startsWith("TRELLO_HTTP_") ? "TRELLO_UPSTREAM_ERROR" : msg,
        message: "Failed to fetch Trello data",
        details: msg,
      },
      status
    );
  }
}
