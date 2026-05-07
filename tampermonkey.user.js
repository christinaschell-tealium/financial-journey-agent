// ==UserScript==
// @name         Teal Financial - Journey Agent Demo
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Use Tealium + OpenAI agent decision to change CTAs and risk behavior on Teal Financial demo site
// @match        https://financial.tealiumdemo.com/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  // ---- Config ----
  // For local development: use http://localhost:3000/decision
  // For remote access (demo on another machine or shared): use your ngrok URL
  // Get your ngrok URL by running: ngrok http --domain=YOUR_STATIC_DOMAIN 3000
  // See README.md for full setup instructions
  const API_URL = "http://localhost:3000/decision";

  // ---- Helpers ----

  function getTealiumVisitorId() {
    try {
      if (window.utag && utag.data && utag.data.tealium_visitor_id) {
        console.log("[TealJourney] Found visitor ID in utag.data:", utag.data.tealium_visitor_id);
        return utag.data.tealium_visitor_id;
      }
    } catch (e) {
      console.warn("[TealJourney] Error reading utag.data:", e);
    }

    // Fallback: cookie
    try {
      const m = document.cookie.match(/tealium_visitor_id=([^;]+)/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        console.log("[TealJourney] Found visitor ID in cookie:", id);
        return id;
      }
    } catch (e) {
      console.warn("[TealJourney] Error reading visitor cookie:", e);
    }

    console.warn("[TealJourney] No tealium_visitor_id found.");
    return null;
  }

  async function fetchDecision(tealiumVisitorId) {
    try {
      const body = {
        customer_email: "test@test.com",             // not using email in this demo
        tealium_visitor_id: tealiumVisitorId || ""
      };

      console.log("[TealJourney] Calling decision API with body:", body);

      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        console.warn("[TealJourney] Decision API error:", res.status);
        return null;
      }

      const json = await res.json();
      console.log("[TealJourney] Decision API response:", json);
      return json;
    } catch (e) {
      console.error("[TealJourney] Failed to call decision API:", e);
      return null;
    }
  }

  function findElementsByText(selector, text) {
    const lower = text.toLowerCase();
    return Array.from(document.querySelectorAll(selector)).filter((el) =>
      el.textContent.trim().toLowerCase() === lower
    );
  }

  // ---- UI updates ----

  function showBanner(message) {
    if (!message) return;

    const banner = document.createElement("div");
    banner.textContent = message;
    banner.style.position = "relative";
    banner.style.width = "100%";
    banner.style.padding = "12px 16px";
    banner.style.background = "#ffe5c2";
    banner.style.color = "#333";
    banner.style.textAlign = "center";
    banner.style.fontWeight = "500";
    banner.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    banner.style.zIndex = "9999";
    banner.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";

    // Insert at top of body
    document.body.insertBefore(banner, document.body.firstChild);
  }

  function updateHeroCTA(nextBestStep) {
    // Find primary "Start Now" / "Start now" buttons/links
    const ctas = [
      ...findElementsByText("a", "Start Now"),
      ...findElementsByText("a", "Start now"),
      ...findElementsByText("button", "Start Now"),
      ...findElementsByText("button", "Start now")
    ];

    if (ctas.length === 0) {
      console.warn("[TealJourney] No Start Now CTAs found.");
      return;
    }

    // For demo, just update the first one (hero)
    const cta = ctas[0];

    switch (nextBestStep) {
      case "resume_application":
        cta.textContent = "Resume Your Application";
        cta.setAttribute("href", "/applications/resume");
        break;
      case "activate_card":
        cta.textContent = "Activate Your Card";
        cta.setAttribute("href", "/cards/activate");
        break;
      case "manage_card":
        cta.textContent = "Manage Your Card";
        cta.setAttribute("href", "/accounts/cards");
        break;
      case "start_new_application":
        cta.textContent = "Apply for a Card";
        cta.setAttribute("href", "/cards/apply");
        break;
      case "contact_support":
        cta.textContent = "Contact a Specialist";
        cta.setAttribute("href", "/contact");
        break;
      default:
        // Leave as-is for "none" or unknown
        console.log("[TealJourney] next_best_step is", nextBestStep, "- leaving CTA as-is.");
        break;
    }

    cta.style.transition = "all 0.2s ease-out";
    cta.style.outline = "2px solid #008080";
  }

  function applyRiskBlock(riskBlock) {
    if (!riskBlock) return;

    console.log("[TealJourney] Applying risk block UI changes.");

    // Choose some “self-service” looking links to disable: loans, credit cards, etc.
    const riskyLinkTexts = [
      "Personal Loans",
      "Business Loans",
      "Credit Cards",
      "Personal Credit Cards",
      "Business Credit Cards",
      "Loan Calculator"
    ];

    const anchors = Array.from(document.querySelectorAll("a"));
    anchors.forEach((a) => {
      const txt = a.textContent.trim();
      if (!txt) return;

      const lower = txt.toLowerCase();
      const isRisky = riskyLinkTexts.some((label) => lower === label.toLowerCase());
      if (!isRisky) return;

      // Visually disable
      a.style.opacity = "0.5";
      a.style.pointerEvents = "none";
      a.style.cursor = "not-allowed";
      a.title = "Some actions are temporarily disabled while we help you in another channel.";
    });
  }

  function applyDecisionToPage(decision) {
    if (!decision) {
      console.warn("[TealJourney] No decision object provided.");
      return;
    }

    const { next_best_step, risk_block, banner_message } = decision;

    if (banner_message) {
      showBanner(banner_message);
    }

    updateHeroCTA(next_best_step);
    applyRiskBlock(risk_block);
  }

  // ---- Main init ----

  async function init() {
    const tealiumVisitorId = getTealiumVisitorId();

    // You can still demo behavior even with null ID (agent will hit its fallback)
    const decision = await fetchDecision(tealiumVisitorId);
    applyDecisionToPage(decision);
  }

  // Give the page a tiny moment to render main content
  window.addEventListener("load", () => {
    setTimeout(init, 500);
  });
})();
