export type Theme = "light" | "dark";
export const THEME_KEY = "theme";
/** "paused" when the visitor has stopped the animations (MotionToggle). */
export const MOTION_KEY = "motion";

/**
 * Runs in <head> before the page paints, so a visitor who chose light never sees a dark flash,
 * and a paused visitor never sees anything move. Dark is the house style; only a saved choice
 * turns it light. Kept out of the client components so the server layout can inline it.
 */
export const themeScript = `try{var d=document.documentElement;if(localStorage.getItem("${MOTION_KEY}")==="paused")d.setAttribute("data-motion","paused");if(localStorage.getItem("${THEME_KEY}")==="light"){d.setAttribute("data-theme","light");document.addEventListener("DOMContentLoaded",function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#ffffff")})}}catch(e){}`;
