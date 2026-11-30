import { z } from "zod";
import { BadRequestError } from "./errors.js";
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
export interface PaginationParams {
  page?: number;
  pageSize?: number;
}
export function parsePagination(params: PaginationParams) {
  const parsed = z
    .object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(12),
    })
    .safeParse(params);
  if (!parsed.success)
    throw new BadRequestError("Invalid pagination.", "VALIDATION_ERROR");
  return {
    ...parsed.data,
    skip: (parsed.data.page - 1) * parsed.data.pageSize,
    take: parsed.data.pageSize,
  };
}
export function paginateResult<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PaginatedResult<T> {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
