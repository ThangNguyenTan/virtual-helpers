export interface BitbucketClientConfig {
  baseUrl?: string;
  username?: string;
  appPassword?: string;
  accessToken?: string;
  fetchImpl?: typeof fetch;
}

export interface ListPrsParams {
  workspace: string;
  repoSlug: string;
  state?: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
  limit?: number;
}

export interface PullRequestSummary {
  id: number;
  title: string;
  state: string;
  author: string;
  sourceBranch: string;
  destinationBranch: string;
  url: string;
  createdOn: string;
  updatedOn: string;
}

export interface GetDiffParams {
  workspace: string;
  repoSlug: string;
  prId: number;
  maxChars?: number;
}

export interface GetCommentsParams {
  workspace: string;
  repoSlug: string;
  prId: number;
  limit?: number;
}

export interface PullRequestComment {
  id: number;
  author: string;
  content: string;
  createdOn: string;
  inlinePath: string | null;
  inlineToLine: number | null;
}

export interface PostCommentParams {
  workspace: string;
  repoSlug: string;
  prId: number;
  content: string;
  inline?: {
    path: string;
    to?: number;
    from?: number;
  };
}

export class BitbucketApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'BitbucketApiError';
  }
}

export class BitbucketClient {
  private readonly baseUrl: string;
  private readonly isServer: boolean;
  private readonly username?: string;
  private readonly appPassword?: string;
  private readonly accessToken?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: BitbucketClientConfig = {}) {
    const rawBase = (
      config.baseUrl?.trim() || 'https://api.bitbucket.org/2.0'
    ).replace(/\/+$/, '');
    this.isServer = !/api\.bitbucket\.org/i.test(rawBase);
    if (this.isServer && !/\/rest\/api\/1\.0$/i.test(rawBase)) {
      this.baseUrl = `${rawBase}/rest/api/1.0`;
    } else {
      this.baseUrl = rawBase;
    }
    this.username = config.username;
    this.appPassword = config.appPassword;
    this.accessToken = config.accessToken;
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch;
  }

  private buildHeaders(accept = 'application/json'): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: accept,
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    } else if (this.username && this.appPassword) {
      const encoded = Buffer.from(
        `${this.username}:${this.appPassword}`,
        'utf8',
      ).toString('base64');
      headers['Authorization'] = `Basic ${encoded}`;
    }

    return headers;
  }

  private async requestJson<T>(
    endpoint: string,
    init: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      ...this.buildHeaders('application/json'),
      ...(init.headers as Record<string, string> | undefined),
    };
    const response = await this.fetchImpl(url, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new BitbucketApiError(
        response.status,
        `Bitbucket API ${response.status} on ${endpoint}: ${detail || response.statusText}`,
      );
    }

    return (await response.json()) as T;
  }

  async listPrs(params: ListPrsParams): Promise<PullRequestSummary[]> {
    const state = params.state ?? 'OPEN';
    const pagelen = Math.min(Math.max(params.limit ?? 20, 1), 50);

    if (this.isServer) {
      const qs = new URLSearchParams({
        state,
        limit: String(pagelen),
      });
      interface ServerPrResponse {
        values?: Array<{
          id: number;
          title?: string;
          state?: string;
          createdDate?: number;
          updatedDate?: number;
          author?: { user?: { displayName?: string; name?: string } };
          fromRef?: { displayId?: string };
          toRef?: { displayId?: string };
          links?: { self?: Array<{ href?: string }> };
        }>;
      }
      const data = await this.requestJson<ServerPrResponse>(
        `/projects/${encodeURIComponent(params.workspace)}/repos/${encodeURIComponent(params.repoSlug)}/pull-requests?${qs.toString()}`,
      );
      return (data.values ?? []).map((pr) => ({
        id: pr.id,
        title: pr.title ?? '',
        state: pr.state ?? state,
        author:
          pr.author?.user?.displayName ??
          pr.author?.user?.name ??
          'Unknown author',
        sourceBranch: pr.fromRef?.displayId ?? '',
        destinationBranch: pr.toRef?.displayId ?? '',
        url: pr.links?.self?.[0]?.href ?? '',
        createdOn: pr.createdDate ? new Date(pr.createdDate).toISOString() : '',
        updatedOn: pr.updatedDate ? new Date(pr.updatedDate).toISOString() : '',
      }));
    }

    const qs = new URLSearchParams({
      state,
      pagelen: String(pagelen),
    });

    interface RawPrResponse {
      values?: Array<{
        id: number;
        title?: string;
        state?: string;
        created_on?: string;
        updated_on?: string;
        author?: { display_name?: string; nickname?: string };
        source?: { branch?: { name?: string } };
        destination?: { branch?: { name?: string } };
        links?: { html?: { href?: string } };
      }>;
    }

    const data = await this.requestJson<RawPrResponse>(
      `/repositories/${encodeURIComponent(params.workspace)}/${encodeURIComponent(params.repoSlug)}/pullrequests?${qs.toString()}`,
    );

    return (data.values ?? []).map((pr) => ({
      id: pr.id,
      title: pr.title ?? '',
      state: pr.state ?? state,
      author:
        pr.author?.display_name ?? pr.author?.nickname ?? 'Unknown author',
      sourceBranch: pr.source?.branch?.name ?? '',
      destinationBranch: pr.destination?.branch?.name ?? '',
      url: pr.links?.html?.href ?? '',
      createdOn: pr.created_on ?? '',
      updatedOn: pr.updated_on ?? '',
    }));
  }

  async getDiff(
    params: GetDiffParams,
  ): Promise<{ diff: string; truncated: boolean; totalChars: number }> {
    const endpoint = this.isServer
      ? `/projects/${encodeURIComponent(params.workspace)}/repos/${encodeURIComponent(params.repoSlug)}/pull-requests/${params.prId}.diff`
      : `/repositories/${encodeURIComponent(params.workspace)}/${encodeURIComponent(params.repoSlug)}/pullrequests/${params.prId}/diff`;
    const url = `${this.baseUrl}${endpoint}`;
    const response = await this.fetchImpl(url, {
      headers: this.buildHeaders('text/plain'),
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new BitbucketApiError(
        response.status,
        `Bitbucket API ${response.status} on ${endpoint}: ${detail || response.statusText}`,
      );
    }

    const fullDiff = await response.text();
    const maxChars = params.maxChars ?? 30000;
    const truncated = fullDiff.length > maxChars;
    return {
      diff: truncated ? fullDiff.slice(0, maxChars) : fullDiff,
      truncated,
      totalChars: fullDiff.length,
    };
  }

  async getComments(
    params: GetCommentsParams,
  ): Promise<PullRequestComment[]> {
    const pagelen = Math.min(Math.max(params.limit ?? 50, 1), 100);

    if (this.isServer) {
      const qs = new URLSearchParams({ limit: String(pagelen) });
      interface ServerActivityResponse {
        values?: Array<{
          action?: string;
          createdDate?: number;
          comment?: {
            id: number;
            text?: string;
            createdDate?: number;
            author?: { displayName?: string; name?: string };
          };
          commentAnchor?: { path?: string; line?: number };
        }>;
      }
      const data = await this.requestJson<ServerActivityResponse>(
        `/projects/${encodeURIComponent(params.workspace)}/repos/${encodeURIComponent(params.repoSlug)}/pull-requests/${params.prId}/activities?${qs.toString()}`,
      );
      return (data.values ?? [])
        .filter((a) => a.action === 'COMMENTED' && a.comment)
        .map((a) => ({
          id: a.comment!.id,
          author:
            a.comment!.author?.displayName ??
            a.comment!.author?.name ??
            'Unknown',
          content: a.comment!.text ?? '',
          createdOn: a.comment!.createdDate
            ? new Date(a.comment!.createdDate).toISOString()
            : '',
          inlinePath: a.commentAnchor?.path ?? null,
          inlineToLine: a.commentAnchor?.line ?? null,
        }));
    }

    const qs = new URLSearchParams({ pagelen: String(pagelen) });

    interface RawCommentResponse {
      values?: Array<{
        id: number;
        created_on?: string;
        user?: { display_name?: string; nickname?: string };
        content?: { raw?: string };
        inline?: { path?: string; to?: number };
      }>;
    }

    const data = await this.requestJson<RawCommentResponse>(
      `/repositories/${encodeURIComponent(params.workspace)}/${encodeURIComponent(params.repoSlug)}/pullrequests/${params.prId}/comments?${qs.toString()}`,
    );

    return (data.values ?? []).map((item) => ({
      id: item.id,
      author: item.user?.display_name ?? item.user?.nickname ?? 'Unknown',
      content: item.content?.raw ?? '',
      createdOn: item.created_on ?? '',
      inlinePath: item.inline?.path ?? null,
      inlineToLine: item.inline?.to ?? null,
    }));
  }

  async postComment(
    params: PostCommentParams,
  ): Promise<{ id: number; url: string; rawContent: string }> {
    if (this.isServer) {
      const endpoint = `/projects/${encodeURIComponent(params.workspace)}/repos/${encodeURIComponent(params.repoSlug)}/pull-requests/${params.prId}/comments`;
      const body: Record<string, unknown> = {
        text: params.content,
      };
      if (params.inline) {
        body['anchor'] = {
          path: params.inline.path,
          ...(params.inline.to !== undefined
            ? { line: params.inline.to, lineType: 'ADDED', fileType: 'TO' }
            : {}),
        };
      }
      interface ServerCreatedComment {
        id: number;
        text?: string;
      }
      const created = await this.requestJson<ServerCreatedComment>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return {
        id: created.id,
        url: '',
        rawContent: created.text ?? params.content,
      };
    }

    const endpoint = `/repositories/${encodeURIComponent(params.workspace)}/${encodeURIComponent(params.repoSlug)}/pullrequests/${params.prId}/comments`;
    const body: Record<string, unknown> = {
      content: { raw: params.content },
    };
    if (params.inline) {
      body['inline'] = params.inline;
    }

    interface CreatedCommentResponse {
      id: number;
      content?: { raw?: string };
      links?: { html?: { href?: string } };
    }

    const created = await this.requestJson<CreatedCommentResponse>(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    return {
      id: created.id,
      url: created.links?.html?.href ?? '',
      rawContent: created.content?.raw ?? params.content,
    };
  }
}
