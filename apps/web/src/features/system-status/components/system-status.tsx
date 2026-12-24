import { getTranslations } from "next-intl/server";

import { Badge } from "@/shared/ui/atoms/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/atoms/card";

import { getReadiness } from "../api/get-readiness";

/** The API's readiness (GET /api/health/ready), read on every request. */
export async function SystemStatus() {
  const t = await getTranslations("SystemStatus");
  const readiness = await getReadiness();

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl">{t("title")}</h1>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <section
            data-testid="system-status"
            data-state={readiness.kind}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-4">
              <span className="font-medium">
                {readiness.kind === "unreachable" ? t("api") : t("database")}
              </span>
              <Badge
                variant={readiness.kind === "ready" ? "default" : "destructive"}
              >
                {t(`badge.${readiness.kind}`)}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {readiness.kind === "problem"
                ? t("detail.problem", { code: readiness.code })
                : t(`detail.${readiness.kind}`)}
            </p>
            {readiness.kind === "problem" &&
              readiness.requestId !== undefined && (
                <p className="text-xs text-muted-foreground">
                  {t("requestId", { id: readiness.requestId })}
                </p>
              )}
          </section>
        </CardContent>
      </Card>
    </main>
  );
}
