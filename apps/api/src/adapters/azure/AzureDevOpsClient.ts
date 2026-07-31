import type { AzureDevOpsPort } from "../../application/ports.js";
import type {
  AzureIteration,
  AzureWorkItem,
  AzureWorkItemsResult
} from "../../domain/types.js";
import {
  AzureAuthenticationException,
  AzureRequestException,
  WorkItemTypeNotFoundException
} from "../../domain/errors.js";

const API_VERSION = "7.1";
const MAX_BATCH_SIZE = 200;
const PREFERRED_STORY_TYPES = ["User Story", "Product Backlog Item", "Historia de usuario", "HU"];

interface AzureListResponse<T> {
  readonly value: readonly T[];
}

interface AzureIterationResponse {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly attributes?: {
    readonly startDate?: string;
    readonly finishDate?: string;
    readonly timeFrame?: "past" | "current" | "future";
  };
}

interface AzureWorkItemTypeResponse {
  readonly name: string;
  readonly isDisabled?: boolean;
}

interface WiqlResponse {
  readonly workItems?: readonly { readonly id: number }[];
}

interface WorkItemResponse {
  readonly id: number;
  readonly fields: Readonly<Record<string, unknown>>;
}

export class AzureDevOpsClient implements AzureDevOpsPort {
  public constructor(
    private readonly organization: string,
    private readonly project: string,
    private readonly team: string
  ) {}

  /** Validates credentials using read-only metadata endpoints. */
  public async validateConnection(
    pat: string
  ): Promise<{ iterationCount: number; workItemTypes: readonly string[] }> {
    const [iterations, workItemTypes] = await Promise.all([
      this.getIterations(pat),
      this.getWorkItemTypes(pat)
    ]);
    return { iterationCount: iterations.length, workItemTypes };
  }

  /** Fetches stories assigned to an identity for the selected sprint window. */
  public async getAssignedWorkItems(input: {
    pat: string;
    assignee: string;
    sprintCount: number;
    workItemType?: string;
  }): Promise<AzureWorkItemsResult> {
    const [allIterations, availableWorkItemTypes] = await Promise.all([
      this.getIterations(input.pat),
      this.getWorkItemTypes(input.pat)
    ]);
    const iterations = this.selectRecentIterations(allIterations, input.sprintCount);
    const workItemType = this.selectWorkItemType(availableWorkItemTypes, input.workItemType);
    const ids = await this.queryIds(input.pat, input.assignee, workItemType, iterations);
    const items = await this.getWorkItems(input.pat, ids, iterations);

    return { iterations, workItemType, availableWorkItemTypes, items };
  }

  private async getIterations(pat: string): Promise<readonly AzureIteration[]> {
    const data = await this.request<AzureListResponse<AzureIterationResponse>>(
      pat,
      `/${this.segment(this.project)}/${this.segment(this.team)}/_apis/work/teamsettings/iterations?api-version=${API_VERSION}`
    );
    return data.value.map((iteration) => ({
      id: iteration.id,
      name: iteration.name,
      path: iteration.path,
      startDate: iteration.attributes?.startDate ?? null,
      finishDate: iteration.attributes?.finishDate ?? null,
      timeFrame: iteration.attributes?.timeFrame
    }));
  }

  private async getWorkItemTypes(pat: string): Promise<readonly string[]> {
    const data = await this.request<AzureListResponse<AzureWorkItemTypeResponse>>(
      pat,
      `/${this.segment(this.project)}/_apis/wit/workitemtypes?api-version=${API_VERSION}`
    );
    return data.value.filter((type) => !type.isDisabled).map((type) => type.name);
  }

  private selectRecentIterations(
    iterations: readonly AzureIteration[],
    count: number
  ): readonly AzureIteration[] {
    const now = Date.now();
    const eligible = iterations.filter((iteration) => {
      if (iteration.timeFrame === "future") return false;
      if (!iteration.startDate) return true;
      return new Date(iteration.startDate).getTime() <= now;
    });

    const sorted = [...eligible].sort(
      (left, right) => this.iterationTimestamp(right) - this.iterationTimestamp(left)
    );
    const current =
      sorted.find((iteration) => iteration.timeFrame === "current") ??
      sorted.find((iteration) => {
        if (!iteration.startDate || !iteration.finishDate) return false;
        return (
          new Date(iteration.startDate).getTime() <= now &&
          new Date(iteration.finishDate).getTime() >= now
        );
      });
    if (!current) return sorted.slice(0, count);
    const previous = sorted.filter(
      (iteration) =>
        iteration.id !== current.id &&
        iteration.timeFrame !== "current" &&
        this.iterationTimestamp(iteration) < this.iterationTimestamp(current)
    );
    return [current, ...previous.slice(0, Math.max(0, count - 1))];
  }

  private iterationTimestamp(iteration: AzureIteration): number {
    return new Date(iteration.finishDate ?? iteration.startDate ?? 0).getTime();
  }

  private selectWorkItemType(
    availableTypes: readonly string[],
    requestedType?: string
  ): string {
    if (requestedType && availableTypes.includes(requestedType)) return requestedType;
    const detected = PREFERRED_STORY_TYPES.find((type) => availableTypes.includes(type));
    if (!detected) throw new WorkItemTypeNotFoundException(availableTypes);
    return detected;
  }

  private async queryIds(
    pat: string,
    assignee: string,
    workItemType: string,
    iterations: readonly AzureIteration[]
  ): Promise<readonly number[]> {
    if (iterations.length === 0) return [];
    const iterationClause = iterations
      .map((iteration) => `[System.IterationPath] = '${this.escapeWiql(iteration.path)}'`)
      .join(" OR ");
    const query = [
      "SELECT [System.Id] FROM WorkItems",
      `WHERE [System.TeamProject] = '${this.escapeWiql(this.project)}'`,
      `AND [System.WorkItemType] = '${this.escapeWiql(workItemType)}'`,
      `AND [System.AssignedTo] = '${this.escapeWiql(assignee)}'`,
      `AND (${iterationClause})`,
      "ORDER BY [System.IterationPath] DESC, [System.Id] ASC"
    ].join(" ");
    const data = await this.request<WiqlResponse>(
      pat,
      `/${this.segment(this.project)}/${this.segment(this.team)}/_apis/wit/wiql?api-version=${API_VERSION}`,
      { method: "POST", body: JSON.stringify({ query }) }
    );
    return data.workItems?.map((item) => item.id) ?? [];
  }

  private async getWorkItems(
    pat: string,
    ids: readonly number[],
    iterations: readonly AzureIteration[]
  ): Promise<readonly AzureWorkItem[]> {
    const batches: number[][] = [];
    for (let index = 0; index < ids.length; index += MAX_BATCH_SIZE) {
      batches.push(ids.slice(index, index + MAX_BATCH_SIZE));
    }
    const responses = await Promise.all(
      batches.map((batch) =>
        this.request<AzureListResponse<WorkItemResponse>>(
          pat,
          `/${this.segment(this.project)}/_apis/wit/workitems?ids=${batch.join(",")}&fields=System.Id,System.Title,System.State,System.WorkItemType,System.IterationPath,System.Tags&api-version=${API_VERSION}`
        )
      )
    );
    const nameByPath = new Map(iterations.map((iteration) => [iteration.path, iteration.name]));
    return responses.flatMap((response) =>
      response.value.map((item) => {
        const iterationPath = this.stringField(item.fields, "System.IterationPath");
        const rawTags = this.stringField(item.fields, "System.Tags");
        return {
          azureId: item.id,
          title: this.stringField(item.fields, "System.Title"),
          type: this.stringField(item.fields, "System.WorkItemType"),
          state: this.stringField(item.fields, "System.State"),
          iterationPath,
          iterationName: nameByPath.get(iterationPath) ?? iterationPath.split("\\").at(-1) ?? iterationPath,
          tags: rawTags ? rawTags.split(";").map((tag) => tag.trim()).filter(Boolean) : [],
          url: `https://dev.azure.com/${this.segment(this.organization)}/${this.segment(this.project)}/_workitems/edit/${item.id}`
        };
      })
    );
  }

  private stringField(fields: Readonly<Record<string, unknown>>, name: string): string {
    const value = fields[name];
    return typeof value === "string" ? value : "";
  }

  private async request<T>(pat: string, path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`https://dev.azure.com/${this.segment(this.organization)}${path}`, {
        ...init,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(`:${pat}`).toString("base64")}`,
          ...init.headers
        },
        signal: AbortSignal.timeout(20_000)
      });
    } catch (error) {
      throw new AzureRequestException(502, { reason: error instanceof Error ? error.name : "network" });
    }
    if (response.status === 401 || response.status === 403) throw new AzureAuthenticationException();
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new AzureRequestException(response.status, { status: response.status, body: body.slice(0, 500) });
    }
    return (await response.json()) as T;
  }

  private segment(value: string): string {
    return encodeURIComponent(value);
  }

  private escapeWiql(value: string): string {
    return value.replaceAll("'", "''");
  }
}
