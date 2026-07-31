import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AzureDevOpsClient } from "../src/adapters/azure/AzureDevOpsClient.js";

describe("AzureDevOpsClient", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-29T12:00:00Z"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("uses the current sprint and four previous sprints for the exact assignee", async () => {
    let wiqlBody = "";
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("teamsettings/iterations")) {
        return json({
          value: [
            iteration("Sprint 60", "2026-08-03", "2026-08-16", "future"),
            iteration("Sprint 59", "2026-07-20", "2026-08-02", "current"),
            iteration("Sprint 58", "2026-07-06", "2026-07-19", "past"),
            iteration("Sprint 57", "2026-06-22", "2026-07-05", "past"),
            iteration("Sprint 56", "2026-06-08", "2026-06-21", "past"),
            iteration("Sprint 55", "2026-05-25", "2026-06-07", "past"),
            iteration("Sprint 54", "2026-05-11", "2026-05-24", "past")
          ]
        });
      }
      if (url.includes("workitemtypes")) {
        return json({ value: [{ name: "Task" }, { name: "User Story" }] });
      }
      if (url.includes("/wiql")) {
        wiqlBody = String(init?.body ?? "");
        return json({ workItems: [{ id: 15001 }] });
      }
      if (url.includes("/workitems?ids=")) {
        return json({
          value: [
            {
              id: 15001,
              fields: {
                "System.Title": "Create endpoint",
                "System.State": "Done",
                "System.WorkItemType": "User Story",
                "System.IterationPath": "Billetera\\Sprint 59",
                "System.Tags": "Backend; API"
              }
            }
          ]
        });
      }
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new AzureDevOpsClient("WallyTech", "Billetera", "Billetera PO");
    const result = await client.getAssignedWorkItems({
      pat: "secret-pat-value",
      assignee: "estor@wally.tech",
      sprintCount: 5
    });

    expect(result.iterations.map((item) => item.name)).toEqual([
      "Sprint 59",
      "Sprint 58",
      "Sprint 57",
      "Sprint 56",
      "Sprint 55"
    ]);
    expect(wiqlBody).toContain("estor@wally.tech");
    expect(wiqlBody).not.toContain("Sprint 54");
    expect(result.items[0]).toMatchObject({ azureId: 15001, iterationName: "Sprint 59" });
  });
});

function iteration(
  name: string,
  startDate: string,
  finishDate: string,
  timeFrame: "past" | "current" | "future"
) {
  return {
    id: name,
    name,
    path: `Billetera\\${name}`,
    attributes: { startDate, finishDate, timeFrame }
  };
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
