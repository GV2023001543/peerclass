const express = require("express");
const { v4: uuidv4 } = require("uuid");
const Session = require("../models/Session");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Create session
router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { title, description, branch, degree } = req.body;
    const roomId = uuidv4().replace(/-/g, "").slice(0, 12);

    const session = await Session.create({
      title,
      description,
      branch,
      degree,
      hostId: req.user.id,
      hostName: req.user.name,
      roomId,
    });

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all live sessions (with optional filters)
router.get("/", async (req, res) => {
  try {
    const filter = { status: "live" };
    if (req.query.branch) filter.branch = req.query.branch;
    if (req.query.degree) filter.degree = req.query.degree;
    if (req.query.q) {
      const search = req.query.q.trim();
      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: "i" } },
          { description: { $regex: search, $options: "i" } },
        ];
      }
    }

    const sessions = await Session.find(filter).sort({ createdAt: -1 });
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get sessions created by the logged-in host
router.get("/host", authMiddleware, async (req, res) => {
  try {
    const sessions = await Session.find({ hostId: req.user.id }).sort({ createdAt: -1 });
    const totalHours = sessions.reduce((sum, session) => {
      const minutes = session.durationMinutes || 0;
      return sum + minutes / 60;
    }, 0);
    res.json({ total: sessions.length, totalHours, sessions });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get single session
router.get("/:roomId", async (req, res) => {
  try {
    const session = await Session.findOne({ roomId: req.params.roomId });
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// End session (host only)
router.patch("/:roomId/end", authMiddleware, async (req, res) => {
  try {
    const session = await Session.findOne({ roomId: req.params.roomId });
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.hostId.toString() !== req.user.id)
      return res.status(403).json({ message: "Only host can end session" });

    session.status = "ended";
    session.endedAt = new Date();
    session.durationMinutes = Math.max(0, Math.round((session.endedAt - session.createdAt) / 60000));
    await session.save();
    res.json({ message: "Session ended", durationMinutes: session.durationMinutes });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Rate a session
router.post("/:roomId/rate", authMiddleware, async (req, res) => {
  try {
    const { rating } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be between 1 and 5" });
    }

    const session = await Session.findOne({ roomId: req.params.roomId });
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (session.hostId.toString() === req.user.id) {
      return res.status(403).json({ message: "Hosts cannot rate their own sessions" });
    }

    const existingRating = session.ratings.find((r) => r.userId.toString() === req.user.id);
    if (existingRating) {
      existingRating.rating = rating;
      existingRating.createdAt = new Date();
    } else {
      session.ratings.push({ userId: req.user.id, userName: req.user.name, rating, createdAt: new Date() });
    }

    session.ratingCount = session.ratings.length;
    session.averageRating =
      session.ratingCount > 0
        ? session.ratings.reduce((sum, r) => sum + r.rating, 0) / session.ratingCount
        : 0;

    await session.save();
    res.json({ averageRating: session.averageRating, ratingCount: session.ratingCount });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
