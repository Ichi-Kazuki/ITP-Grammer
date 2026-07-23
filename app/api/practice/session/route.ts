import { answerLabels, type AnswerLabel } from "../../../../domain/items/types";
import { PracticeService } from "../../../../domain/practice/practice-service";
import { D1PracticeRepository } from "../../../../repositories/d1-practice-repository";

const learnerCookieName = "itp_grammar_learner";

function readCookie(request: Request, name: string) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const pair of cookieHeader.split(";")) {
    const [key, ...value] = pair.trim().split("=");
    if (key === name) {
      return decodeURIComponent(value.join("="));
    }
  }
  return null;
}

function withLearnerCookie(
  response: Response,
  learnerId: string,
  isNew: boolean,
  request: Request,
) {
  if (isNew) {
    const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
    response.headers.append(
      "Set-Cookie",
      `${learnerCookieName}=${encodeURIComponent(
        learnerId,
      )}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`,
    );
  }
  return response;
}

export async function POST(request: Request) {
  const existingLearnerId = readCookie(request, learnerCookieName);
  const learnerId = existingLearnerId ?? crypto.randomUUID();
  const service = new PracticeService(new D1PracticeRepository());

  try {
    const payload = (await request.json().catch(() => ({}))) as {
      action?: "start" | "answer" | "next" | "restart";
      sessionId?: string;
      itemVersionId?: string;
      selectedLabel?: string;
      expectedPosition?: number;
    };
    const action = payload.action ?? "start";
    let view;

    if (action === "start") {
      view = await service.startOrResume(learnerId);
    } else if (action === "restart") {
      view = await service.restart(learnerId);
    } else if (action === "answer") {
      if (
        !payload.sessionId ||
        !payload.itemVersionId ||
        !payload.selectedLabel ||
        !answerLabels.includes(payload.selectedLabel as AnswerLabel)
      ) {
        return Response.json(
          { error: "sessionId, itemVersionId, and A-D selectedLabel are required" },
          { status: 400 },
        );
      }
      view = await service.submitAnswer({
        learnerId,
        sessionId: payload.sessionId,
        itemVersionId: payload.itemVersionId,
        selectedLabel: payload.selectedLabel as AnswerLabel,
      });
    } else if (action === "next") {
      if (
        !payload.sessionId ||
        !payload.itemVersionId ||
        !Number.isInteger(payload.expectedPosition) ||
        (payload.expectedPosition ?? -1) < 0
      ) {
        return Response.json(
          {
            error:
              "sessionId, itemVersionId, and expectedPosition are required",
          },
          { status: 400 },
        );
      }
      view = await service.next({
        learnerId,
        sessionId: payload.sessionId,
        itemVersionId: payload.itemVersionId,
        expectedPosition: payload.expectedPosition as number,
      });
    } else {
      return Response.json({ error: "Unknown action" }, { status: 400 });
    }

    return withLearnerCookie(
      Response.json({ view }),
      learnerId,
      !existingLearnerId,
      request,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected practice error";
    return withLearnerCookie(
      Response.json({ error: message }, { status: 500 }),
      learnerId,
      !existingLearnerId,
      request,
    );
  }
}
