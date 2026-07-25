import { type PipeTransform } from "@nestjs/common";
import { z, type ZodType } from "zod";
import { HttpError } from "../../errors.js";

export class ZodValidationPipe<TInput = unknown, TOutput = unknown>
  implements PipeTransform<TInput, TOutput>
{
  constructor(private readonly schema: ZodType<TOutput, TInput>) {}

  transform(value: TInput): TOutput {
    const parsed = this.schema.safeParse(value);
    if (parsed.success) return parsed.data;

    throw new HttpError(400, "Dados inválidos.", {
      errorCode: "validation_error",
      category: "validation",
      issues: z.treeifyError(parsed.error),
    });
  }
}
