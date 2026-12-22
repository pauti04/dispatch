import { Router } from "express";
import { getUserByUnsubscribeToken, updateUser } from "../db.js";
import { asyncRoute } from "../async-route.js";

const router = Router();

const unsubscribe = asyncRoute(async (req, res) => {
  const token = String(req.query.t || req.query.token || "");
  if (!token) return res.status(400).json({ error: "missing token" });

  const user = await getUserByUnsubscribeToken(token);
  if (!user) return res.status(404).json({ error: "invalid token" });

  if (user.status !== "unsubscribed") {
    await updateUser(user.id, { status: "unsubscribed" });
  }
  res.json({ ok: true, email: user.email });
});

router.get("/", unsubscribe);
// Mail clients send a POST for one-click unsubscribe (RFC 8058).
router.post("/", unsubscribe);

export default router;
