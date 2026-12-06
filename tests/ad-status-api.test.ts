import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  buildAutoPatch,
  createAdStatusHandler,
  mapProgramState,
  type AdStatusRecord,
  type AdStatusRepository,
} from "../src/lib/cy-ad-status/handler";

const SECRET = "test-secret-with-at-least-32-characters";

function baseRow(overrides: Partial<AdStatusRecord> = {}): AdStatusRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    external_key: "CYAD-20261206-ABC123",
    title: "가락동46 2층",
    property_number: null,
    naver_status: "pending",
    cy_status: "pending",
    karrot_status: "pending",
    blog_status: "pending",
    naver_source: "manual",
    cy_source: "manual",
    karrot_source: "manual",
    blog_source: "manual",
    ...overrides,
  };
}

function memoryRepository(initial: AdStatusRecord[] = []) {
  const rows = [...initial];
  const repository: AdStatusRepository = {
    async findByExternalKey(key) {
      return rows.find((row) => row.external_key === key) ?? null;
    },
    async insert(values) {
      const row = baseRow({ id: `id-${rows.length + 1}`, ...(values as object) } as Partial<AdStatusRecord>);
      rows.push(row);
      return row;
    },
    async update(id, patch) {
      const row = rows.find((item) => item.id === id)!;
      Object.assign(row, patch);
      return row;
    },
  };
  return { rows, repository };
}

function post(body: unknown, secret: string | null = SECRET) {
  return new Request("https://cy-office.com/api/cy/ad-status", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret ? { authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

const payload = {
  external_key: "CYAD-20261206-ABC123",
  title: "가락동46 2층",
  platform: "naver",
  state: "자동완료",
};

describe("광고프로그램 상태 -> 현황판 상태", () => {
  test("프로그램 상태 이름을 현황판 상태로 바꾼다", () => {
    assert.equal(mapProgramState("자동완료"), "posted");
    assert.equal(mapProgramState("수동완료"), "posted");
    assert.equal(mapProgramState("오류"), "failed");
    assert.equal(mapProgramState("자동화중"), "written");
    assert.equal(mapProgramState("대기"), "pending");
    assert.equal(mapProgramState("제외"), null);
    assert.equal(mapProgramState("posted"), "posted");
    assert.equal(mapProgramState("엉뚱한값"), undefined);
  });
});

describe("buildAutoPatch", () => {
  test("대기 칸은 프로그램이 바꾼다", () => {
    const patch = buildAutoPatch(baseRow(), "naver_status", "posted");
    assert.deepEqual(patch, { naver_status: "posted", naver_source: "auto" });
  });

  test("직접 바꾼 칸(대기 아님)은 덮어쓰지 않는다", () => {
    const row = baseRow({ naver_status: "hold", naver_source: "manual" });
    assert.equal(buildAutoPatch(row, "naver_status", "posted"), null);
  });

  test("자동으로 바뀐 칸은 다시 자동으로 바꿀 수 있다", () => {
    const row = baseRow({ naver_status: "failed", naver_source: "auto" });
    assert.deepEqual(buildAutoPatch(row, "naver_status", "posted"), {
      naver_status: "posted",
      naver_source: "auto",
    });
  });

  test("같은 상태면 바꾸지 않고, 매물번호는 비어 있을 때만 채운다", () => {
    const row = baseRow({ cy_status: "posted", cy_source: "auto" });
    assert.equal(buildAutoPatch(row, "cy_status", "posted"), null);
    assert.deepEqual(buildAutoPatch(row, "cy_status", "posted", "CY-0291"), {
      property_number: "CY-0291",
    });
    const withNumber = baseRow({ property_number: "CY-0001" });
    assert.equal(buildAutoPatch(withNumber, "cy_status", "pending", "CY-0291"), null);
  });
});

describe("POST /api/cy/ad-status", () => {
  test("비밀키가 없거나 틀리면 거절한다", async () => {
    const { repository, rows } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    assert.equal((await handler(post(payload, null))).status, 401);
    assert.equal((await handler(post(payload, "x".repeat(40)))).status, 401);
    assert.equal(rows.length, 0);
  });

  test("서버에 비밀키가 없으면 503", async () => {
    const { repository } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => undefined, repository });
    assert.equal((await handler(post(payload))).status, 503);
  });

  test("처음 보내면 행을 만들고(201) 자동으로 기록한다", async () => {
    const { repository, rows } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    const response = await handler(post(payload));
    assert.equal(response.status, 201);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].naver_status, "posted");
    assert.equal(rows[0].naver_source, "auto");
    assert.equal(rows[0].cy_status, "pending");
  });

  test("같은 매물 키로 다시 보내면 새 행 없이 그 행을 갱신한다", async () => {
    const { repository, rows } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    await handler(post(payload));
    const second = await handler(
      post({ ...payload, platform: "daangn", state: "오류", property_number: "CY-0291" }),
    );
    assert.equal(second.status, 200);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].karrot_status, "failed");
    assert.equal(rows[0].property_number, "CY-0291");
    assert.equal(rows[0].naver_status, "posted");
  });

  test("직접 바꾼 칸은 프로그램이 덮어쓰지 않는다", async () => {
    const { repository, rows } = memoryRepository([
      baseRow({ naver_status: "hold", naver_source: "manual" }),
    ]);
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    const response = await handler(post(payload));
    const json = (await response.json()) as { changed: boolean };
    assert.equal(response.status, 200);
    assert.equal(json.changed, false);
    assert.equal(rows[0].naver_status, "hold");
  });

  test("제외 상태는 행을 만들지 않는다", async () => {
    const { repository, rows } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    const response = await handler(post({ ...payload, state: "제외" }));
    assert.equal(response.status, 200);
    assert.equal(rows.length, 0);
  });

  test("알 수 없는 플랫폼·상태·빈 값은 400", async () => {
    const { repository } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    assert.equal((await handler(post({ ...payload, platform: "facebook" }))).status, 400);
    assert.equal((await handler(post({ ...payload, state: "뭔가" }))).status, 400);
    assert.equal((await handler(post({ ...payload, external_key: "" }))).status, 400);
    assert.equal((await handler(post({ ...payload, title: "" }))).status, 400);
  });

  test("POST 외 방식은 405", async () => {
    const { repository } = memoryRepository();
    const handler = createAdStatusHandler({ getSecret: () => SECRET, repository });
    const response = await handler(
      new Request("https://cy-office.com/api/cy/ad-status", { method: "GET" }),
    );
    assert.equal(response.status, 405);
  });
});
