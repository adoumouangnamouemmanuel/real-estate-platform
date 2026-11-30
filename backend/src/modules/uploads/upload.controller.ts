import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../../types/index.js";
import { BadRequestError } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";
import * as service from "./upload.service.js";
export async function uploadFile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.file) throw new BadRequestError("No file uploaded");
    if (req.body.folder && req.body.folder !== "listings")
      throw new BadRequestError("Invalid upload folder");
    sendSuccess(
      res,
      await service.saveFile(
        req.file.originalname,
        req.file.buffer,
        (req as AuthenticatedRequest).user.developerId!,
      ),
      201,
    );
  } catch (error) {
    next(error);
  }
}
export async function deleteUpload(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await service.deleteUpload(
      String(req.params.publicId),
      (req as AuthenticatedRequest).user.developerId!,
    );
    sendSuccess(res, null);
  } catch (error) {
    next(error);
  }
}
