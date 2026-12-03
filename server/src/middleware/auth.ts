import type { Request, Response, NextFunction } from "express";
import { createHash, randomBytes } from "node:crypto";
import type { Store, Row } from "../database/db.ts";
import { fail } from "../services/operations.ts";
declare global {
  namespace Express {
    interface Request {
      user: Row;
    }
  }
}
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const cookieToken = (req: Request) => {
  const value = req.headers.cookie
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("hive_session="))
    ?.slice(13);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : "";
};
export function authentication(s: Store) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = s.get(
      "SELECT u.id,u.username,u.role,u.student_id,u.assigned_floor FROM sessions se JOIN users u ON u.id=se.user_id WHERE se.token_hash=? AND se.expires_at>? AND u.disabled=0",
      tokenHash(cookieToken(req)),
      new Date().toISOString(),
    );
    if (!user)
      return res.status(401).json({ error: "Войдите в свою учётную запись" });
    req.user = user;
    next();
  };
}
export const roles =
  (...allowed: string[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!allowed.includes(req.user.role))
      return next(
        Object.assign(new Error("Недостаточно прав"), { status: 403 }),
      );
    next();
  };
export const newToken = () => randomBytes(32).toString("hex");
export function protectOrigin(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.origin;
    const allowed = new Set([
      `http://${req.headers.host}`,
      `https://${req.headers.host}`,
      "http://127.0.0.1:5173",
      "http://localhost:5173",
    ]);
    if (origin && !allowed.has(origin))
      fail(403, "Недопустимый источник запроса");
    if (req.headers["sec-fetch-site"] === "cross-site")
      fail(403, "Межсайтовый запрос отклонён");
    if (req.method !== "DELETE" && !req.is("application/json"))
      fail(415, "Требуется application/json");
  }
  next();
}
