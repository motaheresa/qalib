import { Body, Controller, Get, Logger, Module, Post } from "@nestjs/common";
import { z } from "zod";

import { Public } from "../../src/common/auth/public.decorator.js";
import { getRequestId } from "../../src/common/request-context/request-context.js";
import { ZodValidationPipe } from "../../src/common/validation/zod-validation.pipe.js";

export const SECRET_IN_ERROR = "database password is hunter2";

const createThingSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().int(),
});

/** No @Public(): the deny-by-default guard must reject it. */
@Controller("test")
class PrivateTestController {
  @Get("private")
  private(): { ok: true } {
    return { ok: true };
  }
}

/** Test-only routes, mounted only by the tests. */
@Public()
@Controller("test")
class PublicTestController {
  private readonly logger = new Logger("TestRoutes");

  @Get("boom")
  boom(): never {
    throw new Error(SECRET_IN_ERROR);
  }

  @Post("things")
  create(
    @Body(new ZodValidationPipe(createThingSchema))
    body: z.infer<typeof createThingSchema>,
  ): z.infer<typeof createThingSchema> {
    return body;
  }

  @Get("log")
  log(): { requestId: string | undefined } {
    this.logger.log({
      msg: "inside handler",
      password: "p4ssw0rd-value",
      apiKey: "api-key-value",
      nested: { token: "token-value", deeper: { secret: "secret-value" } },
    });
    return { requestId: getRequestId() };
  }
}

@Module({ controllers: [PrivateTestController, PublicTestController] })
export class TestRoutesModule {}
