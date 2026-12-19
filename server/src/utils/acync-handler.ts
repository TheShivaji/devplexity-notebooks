import type { Request, Response, NextFunction , RequestHandler } from 'express';
type acyncHandlerTyep = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;
export const  ascyncHandler = (handler : acyncHandlerTyep) : RequestHandler => {
  return (req , res, next) => {
    void handler(req, res, next).catch(next);
  }
}
