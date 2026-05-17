const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    branch: {
      type: String,
      required: true,
      enum: ["CSE", "ECE", "EEE", "IoT", "MECH", "CIVIL", "OTHER"],
    },
    degree: {
      type: String,
      required: true,
      enum: ["B.Tech", "M.Tech"],
    },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    hostName: { type: String, required: true },
    roomId: { type: String, required: true, unique: true },
    status: { type: String, enum: ["live", "ended"], default: "live" },
    participantCount: { type: Number, default: 0 },
    endedAt: { type: Date },
    durationMinutes: { type: Number, default: 0 },
    ratings: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        userName: { type: String, required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    averageRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Session", sessionSchema);
