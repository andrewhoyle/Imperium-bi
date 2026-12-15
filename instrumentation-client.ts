import { initBotId } from "botid/client/core";

// Vercel BotID: attaches its challenge headers to the form posts that send email.
// The server side is checkBotId() in app/api/contact/route.ts.
initBotId({
  protect: [{ path: "/api/contact", method: "POST" }],
});
