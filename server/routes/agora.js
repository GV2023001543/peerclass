const express = require("express");
const { RtcTokenBuilder, RtcRole } = require("agora-access-token");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

router.get("/token/:roomId", authMiddleware, (req, res) => {
  try {
    const { roomId } = req.params;
    const uid = 0; // 0 = let Agora assign
    const role = RtcRole.PUBLISHER;
    const expireTime = 3600; // 1 hour
    const currentTime = Math.floor(Date.now() / 1000);
    const privilegeExpireTime = currentTime + expireTime;

    const token = RtcTokenBuilder.buildTokenWithUid(
      process.env.AGORA_APP_ID,
      process.env.AGORA_APP_CERTIFICATE,
      roomId,
      uid,
      role,
      privilegeExpireTime
    );

    res.json({ token, appId: process.env.AGORA_APP_ID });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
