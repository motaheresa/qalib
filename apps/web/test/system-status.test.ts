import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { toReadiness } from "../src/features/system-status/api/readiness";
import { systemStatusMessages } from "../src/features/system-status/messages";

describe("toReadiness", () => {
  it("is ready when the API answered ok", () => {
    expect(
      toReadiness({ ok: true, status: 200, data: { status: "ok" } }),
    ).toEqual({
      kind: "ready",
    });
  });

  it("shows the problem's code and request id", () => {
    expect(
      toReadiness({
        ok: false,
        status: 503,
        problem: {
          type: "about:blank",
          title: "Service Unavailable",
          status: 503,
          instance: "/api/health/ready",
          code: "SERVICE_UNAVAILABLE",
          request_id: "req-1",
        },
      }),
    ).toEqual({
      kind: "problem",
      code: "SERVICE_UNAVAILABLE",
      requestId: "req-1",
    });
  });

  it("is unreachable without a usable answer", () => {
    expect(
      toReadiness({
        ok: false,
        status: null,
        problem: null,
        error: "fetch failed",
      }),
    ).toEqual({ kind: "unreachable" });
  });
});

describe("system status messages", () => {
  const translate = (locale: "en" | "ar") =>
    createTranslator({
      locale,
      messages: { SystemStatus: systemStatusMessages[locale] },
      namespace: "SystemStatus",
    });

  it("translates the 503 problem in both languages", () => {
    expect(
      translate("en")("detail.problem", { code: "SERVICE_UNAVAILABLE" }),
    ).toBe(
      "The database is not reachable. The API can't serve requests until it is back.",
    );
    expect(
      translate("ar")("detail.problem", { code: "SERVICE_UNAVAILABLE" }),
    ).toBe(
      "لا يمكن الوصول إلى قاعدة البيانات. لن يستطيع الـ API خدمة الطلبات حتى تعود.",
    );
  });

  it("falls back to a generic message with the code for other problems", () => {
    expect(translate("en")("detail.problem", { code: "INTERNAL_ERROR" })).toBe(
      "The API reported a problem (INTERNAL_ERROR).",
    );
    expect(translate("ar")("detail.problem", { code: "INTERNAL_ERROR" })).toBe(
      "أبلغ الـ API عن مشكلة (INTERNAL_ERROR).",
    );
  });
});
