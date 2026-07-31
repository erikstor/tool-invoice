import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("App", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the secure Azure connection as the first action", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: {
              profile: null,
              invoices: [],
              azure: {
                connected: false,
                organization: "WallyTech",
                project: "Billetera",
                team: "Billetera PO",
                defaultAssignee: "estor@wally.tech"
              },
              outputDirectory: "C:/invoices",
              csrfToken: "csrf"
            }
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    render(<App />);

    expect(await screen.findByRole("button", { name: "Conectar con Azure" })).toBeTruthy();
    expect(screen.getByText("El PAT se valida y se conserva solo en memoria durante una hora.")).toBeTruthy();
  });

  it("orders sprints newest first and selects only the newest sprint", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/api/bootstrap")) return bootstrapResponse(true);
        if (url.includes("/api/azure/work-items")) {
          return jsonResponse({
            iterations: [
              iteration("Sprint 59"),
              iteration("Sprint 58"),
              iteration("Sprint 57")
            ],
            workItemType: "User Story",
            availableWorkItemTypes: ["User Story"],
            items: [
              workItem(15701, "Sprint 57"),
              workItem(15902, "Sprint 59"),
              workItem(15801, "Sprint 58"),
              workItem(15901, "Sprint 59")
            ]
          });
        }
        return jsonResponse({}, 404);
      })
    );

    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Sincronizar/ }));

    const sprintHeadings = await screen.findAllByRole("button", { name: /^Sprint/ });
    expect(
      sprintHeadings.map((heading) => heading.querySelector("span")?.textContent)
    ).toEqual(["Sprint 59", "Sprint 58", "Sprint 57"]);
    expect((screen.getByRole("checkbox", { name: /HU 15901/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: /HU 15902/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: /HU 15801/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("checkbox", { name: /HU 15701/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText("2 de 4 seleccionadas")).toBeTruthy();
  });

  it("dismisses notifications after three seconds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/api/bootstrap")) return bootstrapResponse(true);
        if (url.includes("/api/azure/work-items")) {
          return jsonResponse({
            iterations: [iteration("Sprint 59")],
            workItemType: "User Story",
            availableWorkItemTypes: ["User Story"],
            items: []
          });
        }
        return jsonResponse({}, 404);
      })
    );

    render(<App />);
    const syncButton = await screen.findByRole("button", { name: /Sincronizar/ });
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(syncButton);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole("status")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(2_999);
    });
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).toBeNull();
  });
});

function bootstrapResponse(connected: boolean): Response {
  return jsonResponse({
    profile: null,
    invoices: [],
    azure: {
      connected,
      organization: "WallyTech",
      project: "Billetera",
      team: "Billetera PO",
      defaultAssignee: "estor@wally.tech"
    },
    outputDirectory: "C:/invoices",
    csrfToken: "csrf"
  });
}

function iteration(name: string) {
  return {
    id: name,
    name,
    path: `Billetera\\${name}`,
    startDate: null,
    finishDate: null
  };
}

function workItem(azureId: number, sprint: string) {
  return {
    azureId,
    title: `Work item ${azureId}`,
    type: "User Story",
    state: "Done",
    iterationPath: `Billetera\\${sprint}`,
    iterationName: sprint,
    tags: [],
    url: `https://example.test/${azureId}`
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: status < 400, data }), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
